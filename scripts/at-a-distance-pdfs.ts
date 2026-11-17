// Generates the two downloads of each "at a distance" lesson: its slides and
// its speaker notes, as PDFs. Like the printables they are made offline,
// written to out/ and served from the bucket, never committed.
//
//   pnpm run build:local && pnpm run preview     (in another terminal)
//   pnpm run pdfs:at-a-distance [site URL, default http://localhost:8787]
//
// This writes out/slides/en/<lesson>/<lesson>-slides.pdf and
// <lesson>-speaker-notes.pdf, the names and layout the Django site used
// beneath /static/slides/. Upload out/slides/ to <bucket>/slides/.
//
// The Django site made the slides PDF with decktape and the speaker notes
// with WeasyPrint, from a screenshot of every slide. Here one headless Chrome
// does both, the way decktape does: it steps through the deck, printing each
// slide as a page (joined by pdfunite, from poppler) and taking its picture,
// then prints a page of this script's own that sets each picture beside the
// slide's notes. reveal.js's own print view is not used: it lays slides out
// afresh, and the decks' full-height interactives do not survive that.
//
// Needs a Chrome or Chromium (CHROME_PATH, or the one agent-browser
// installed) and pdfunite on the PATH. The decks embed interactives from
// csfieldguide.org.nz, so it needs the network too.

import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "astro/zod";
import { parse } from "yaml";

const site = (process.argv[2] ?? "http://localhost:8787").replace(/\/$/, "");
const locale = "en";
const out = path.resolve("out/slides", locale);
const { lessons } = z
  .object({ lessons: z.array(z.string()) })
  .parse(parse(fs.readFileSync("src/content/structure/at-a-distance/structure.yaml", "utf8")));

// The slide size the decks are drawn at, which is also the PDF's page size.
const WIDTH = 1920;
const HEIGHT = 1080;
// What the Django site's file-generation view turned off, and what decktape
// turns off itself.
const DECK_QUERY = "hide-controls-modal&fragments=false&slideNumber=false&controls=false";
// how long a slide gets to draw: an embedded interactive needs the longest
const SETTLE_MS = { plain: 400, frame: 5000 };

function findChrome(): string {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const installed = path.join(os.homedir(), ".agent-browser/browsers");
  const versions = fs.existsSync(installed) ? fs.readdirSync(installed).toSorted() : [];
  const newest = versions.at(-1);
  if (!newest) throw new Error("no Chrome found: set CHROME_PATH");
  return path.join(installed, newest, "chrome");
}

// --- a minimal Chrome DevTools Protocol client -------------------------------

interface Chrome {
  send<T = unknown>(method: string, params?: Record<string, unknown>): Promise<T>;
  close(): void;
}

async function launchChrome(profile: string): Promise<Chrome> {
  const child = spawn(
    findChrome(),
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  const browserUrl = await new Promise<string>((resolve, reject) => {
    let log = "";
    child.stderr.on("data", (chunk: Buffer) => {
      log += chunk.toString();
      const match = /DevTools listening on (ws:\/\/\S+)/.exec(log);
      if (match) resolve(match[1]);
    });
    child.on("exit", () => reject(new Error(`Chrome exited before it was ready:\n${log}`)));
  });
  const { port } = new URL(browserUrl);
  const targets = z
    .array(z.object({ type: z.string(), webSocketDebuggerUrl: z.string() }))
    .parse(await (await fetch(`http://127.0.0.1:${port}/json`)).json());
  const socket = new WebSocket(
    targets.find((target) => target.type === "page")!.webSocketDebuggerUrl,
  );
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve);
    socket.addEventListener("error", reject);
  });

  let nextId = 0;
  const pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (error: Error) => void }
  >();
  socket.addEventListener("message", (event) => {
    const message = z
      .object({
        id: z.number().optional(),
        result: z.unknown().optional(),
        error: z.object({ message: z.string() }).optional(),
      })
      .parse(JSON.parse(z.string().parse(event.data)));
    if (message.id === undefined) return;
    const call = pending.get(message.id)!;
    pending.delete(message.id);
    if (message.error) call.reject(new Error(message.error.message));
    else call.resolve(message.result);
  });

  return {
    send: (method, params = {}) =>
      new Promise((resolve, reject) => {
        nextId += 1;
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- CDP reply type is asserted by send<T>'s caller
        pending.set(nextId, { resolve: (value) => resolve(value as never), reject });
        socket.send(JSON.stringify({ id: nextId, method, params }));
      }),
    close: () => {
      socket.close();
      child.kill();
    },
  };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function evaluate<T>(chrome: Chrome, expression: string): Promise<T> {
  const { result } = await chrome.send<{ result: { value: T } }>("Runtime.evaluate", {
    expression,
    returnByValue: true,
  });
  return result.value;
}

/** One thing after another: Chrome has a single page to do them on. */
const inTurn = <T>(items: T[], each: (item: T, index: number) => Promise<void>) =>
  items.reduce((done, item, index) => done.then(() => each(item, index)), Promise.resolve());

async function waitFor(chrome: Chrome, expression: string, what: string, attempts = 120) {
  if (await evaluate<boolean>(chrome, expression)) return;
  if (attempts === 0) throw new Error(`timed out waiting for ${what}`);
  await sleep(250);
  await waitFor(chrome, expression, what, attempts - 1);
}

async function printTo(chrome: Chrome, file: string, options: Record<string, unknown>) {
  const { data } = await chrome.send<{ data: string }>("Page.printToPDF", {
    printBackground: true,
    ...options,
  });
  fs.writeFileSync(file, Buffer.from(data, "base64"));
}

// --- the speaker-notes document ----------------------------------------------
// templates/at_a_distance/components/base-speaker-notes-pdf.html and
// static/scss/at-a-distance/speaker-notes-pdf.print.scss, as one page.

const escapeHtml = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

function notesDocument(title: string, slides: { image: string; notes: string | null }[]): string {
  const heading = `${escapeHtml(title)} (Speaker Notes)`;
  return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<title>${heading}</title>
<style>
${fs.readFileSync("src/styles/at-a-distance/speaker-notes.css", "utf8")}
@page {
  size: A4;
  margin: 10mm 10mm 20mm;

  @bottom-left {
    color: #888;
    font-family: "Public Sans", "Noto Sans", sans-serif;
    font-size: 0.8em;
    content: "${title.replaceAll(/["\\]/g, "")} (Speaker Notes) - csunplugged.org";
  }

  @bottom-right {
    color: #888;
    font-family: "Public Sans", "Noto Sans", sans-serif;
    font-size: 0.8em;
    content: "Page " counter(page) " of " counter(pages);
  }
}
body {
  margin: 0;
  font-family: "Public Sans", "Noto Sans", sans-serif;
}
h1, h2 {
  font-weight: normal;
}
#slides h2 {
  clear: both;
  margin-bottom: 3mm;
  padding-top: 5mm;
  border-bottom: 1px solid #800256;
  break-after: avoid;
}
#slides .slide,
#slides .speech-bubble {
  break-inside: avoid;
}
#slides .slide-thumbnail {
  float: right;
  width: 60mm;
  border: 0.2mm solid grey;
}
#slides .speaker-notes {
  width: 120mm;
}
.text-muted {
  color: grey;
}
</style>
</head>
<body>
<div id="slides">
<h1>${heading}</h1>
${slides
  .map(
    (slide, index) => `<div class="slide">
<h2>Slide ${index + 1}</h2>
<img src="${slide.image}" class="slide-thumbnail" alt="">
<div class="speaker-notes">
${slide.notes ?? '<span class="text-muted">No speaker notes for this slide.</span>'}
</div>
</div>`,
  )
  .join("\n")}
</div>
</body>
</html>
`;
}

// --- one lesson at a time ------------------------------------------------------

const work = fs.mkdtempSync(path.join(os.tmpdir(), "at-a-distance-pdfs-"));
const chrome = await launchChrome(path.join(work, "profile"));

try {
  await chrome.send("Page.enable");
  await inTurn(lessons, async (lesson) => {
    const to = path.join(out, lesson);
    fs.mkdirSync(to, { recursive: true });
    const pages = path.join(work, lesson);
    fs.mkdirSync(pages);

    // the deck as it is presented, at exactly one slide to the page
    await chrome.send("Emulation.setDeviceMetricsOverride", {
      width: WIDTH,
      height: HEIGHT,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await chrome.send("Emulation.setEmulatedMedia", { media: "screen" });
    await chrome.send("Page.navigate", {
      url: `${site}/${locale}/at-a-distance/${lesson}/slides/?${DECK_QUERY}`,
    });
    await waitFor(chrome, "window.Reveal?.isReady()", "the deck");

    const { title, slides } = await evaluate<{
      title: string;
      slides: { notes: string | null; frame: boolean }[];
    }>(
      chrome,
      `({
        title: document.title,
        slides: Reveal.getSlides().map((slide) => ({
          notes: slide.querySelector('aside.notes')?.innerHTML ?? null,
          frame: slide.querySelector('iframe') !== null,
        })),
      })`,
    );

    const pdfs: string[] = [];
    const pictures: string[] = [];
    await inTurn(slides, async (slide, index) => {
      await evaluate(chrome, `Reveal.slide(${index})`);
      await sleep(slide.frame ? SETTLE_MS.frame : SETTLE_MS.plain);
      const name = String(index + 1).padStart(3, "0");
      pdfs.push(path.join(pages, `${name}.pdf`));
      await printTo(chrome, pdfs.at(-1)!, {
        paperWidth: WIDTH / 96,
        paperHeight: HEIGHT / 96,
        marginTop: 0,
        marginBottom: 0,
        marginLeft: 0,
        marginRight: 0,
        pageRanges: "1",
      });
      const { data } = await chrome.send<{ data: string }>("Page.captureScreenshot", {
        format: "jpeg",
        quality: 85,
      });
      pictures.push(`${name}.jpg`);
      fs.writeFileSync(path.join(pages, pictures.at(-1)!), Buffer.from(data, "base64"));
    });
    execFileSync("pdfunite", [...pdfs, path.join(to, `${lesson}-slides.pdf`)]);

    const document = path.join(pages, "speaker-notes.html");
    fs.writeFileSync(
      document,
      notesDocument(
        title,
        slides.map((slide, index) => ({ image: pictures[index], notes: slide.notes })),
      ),
    );
    await chrome.send("Emulation.setEmulatedMedia", { media: "" });
    await chrome.send("Page.navigate", { url: pathToFileURL(document).href });
    await waitFor(
      chrome,
      "location.protocol === 'file:' && document.readyState === 'complete' && Array.from(document.images).every((image) => image.complete)",
      "the speaker notes",
    );
    await printTo(chrome, path.join(to, `${lesson}-speaker-notes.pdf`), {
      preferCSSPageSize: true,
    });
    console.log(`${lesson}: ${slides.length} slides`);
  });
} finally {
  chrome.close();
  fs.rmSync(work, { recursive: true, force: true });
}
