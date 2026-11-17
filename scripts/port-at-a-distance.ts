// One-off port of the "CS Unplugged at a distance" section from the Django
// site (uccser/cs-unplugged). Like scripts/port-topic.ts it keeps upstream's
// layout, structure YAML beside per-locale text, and adds the two things that
// section keeps in Django templates rather than in content files: the slide
// decks and the delivery guide.
//
//   pnpm run port:at-a-distance <path to upstream csunplugged/ dir>
//
// What lands where:
//   src/content/structure/at-a-distance/   structure YAML, and each deck's
//                                          own <script> (language-neutral)
//   src/content/en/at-a-distance/          introductions (MDX), supporting
//                                          resources (YAML), slides (HTML),
//                                          the delivery guide (MDX)
//   src/assets/img/                        the images all of those use

import fs from "node:fs";
import path from "node:path";
import { parseJsonString } from "../src/lib/guards.ts";
import { convertSlides } from "./django-slides.ts";
import { vertoToMdx } from "./verto.ts";

const [upstreamArg] = process.argv.slice(2);
if (!upstreamArg) {
  console.error("usage: pnpm run port:at-a-distance <upstream csunplugged dir>");
  process.exit(1);
}

const upstream = path.resolve(upstreamArg);
const upstreamContent = path.join(upstream, "at_a_distance/content");
const templates = path.join(upstream, "templates");
const structureTo = path.resolve("src/content/structure/at-a-distance");
const locale = "en";
const DJANGO_SITE = "https://www.csunplugged.org";
const textTo = path.resolve("src/content", locale, "at-a-distance");
const assets = path.resolve("src/assets");

// images the page templates name, rather than the content
const images = new Set([
  "img/cs-unplugged-logo-at-a-distance.svg",
  "img/cs-unplugged-logo-at-a-distance-white.svg",
  "img/at_a_distance/teaching-online.png",
  "img/at_a_distance/computer-thumbs-up.png",
  "img/at_a_distance/tile-background.png",
  "img/at_a_distance/button-open-slides.svg",
  "img/at_a_distance/button-download-speaker-notes.svg",
  "img/at_a_distance/button-download-slides.svg",
]);
const notes = new Map<string, number>();
const note = (text: string) => notes.set(text, (notes.get(text) ?? 0) + 1);

function write(file: string, text: string) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

// Link targets verto resolves through Django's URL names. scripts/verto.ts
// knows the topic routes; these are the ones only this section links to.
const NAMED_ROUTES: Record<string, (...args: string[]) => string> = {
  "at_a_distance:delivery-guide": () => `/${locale}/at-a-distance/delivery-guide/`,
  "at_a_distance:lesson": (lesson) => `/${locale}/at-a-distance/${lesson}/`,
  "at_home:activity": (activity) => {
    const route = `/${locale}/at-home/${activity}/`;
    if (fs.existsSync("src/pages/[locale]/at-home")) return route;
    // the build fails on a link to a page it did not build, so until the
    // at-home section is ported the link goes to the Django site's page
    note("link to an at-home activity points at the Django site: at-home is not ported yet");
    return `${DJANGO_SITE}${route}`;
  },
};

function resolveRoutes(markdown: string): string {
  return markdown.replaceAll(
    /\]\('([a-z_:-]+)'((?:\s+'[^']*')*)\)/g,
    (whole, route: string, raw: string) => {
      const resolve = NAMED_ROUTES[route];
      if (!resolve) return whole;
      note(`named route ${route} resolved to a path`);
      return `](${resolve(...Array.from(raw.matchAll(/'([^']*)'/g), (m) => m[1]))})`;
    },
  );
}

// --- structure and lesson text ---------------------------------------------

const structure = fs.readFileSync(path.join(upstreamContent, "structure/structure.yaml"), "utf8");
write(path.join(structureTo, "structure.yaml"), structure);
const lessons = Array.from(structure.matchAll(/^\s+-\s+([a-z-]+)\s*$/gm), (m) => m[1]);

const names = new Map<string, string>();
for (const lesson of lessons) {
  fs.cpSync(
    path.join(upstreamContent, "structure", lesson, `${lesson}.yaml`),
    path.join(structureTo, lesson, `${lesson}.yaml`),
  );
  const from = path.join(upstreamContent, locale, lesson);
  const introduction = vertoToMdx(
    resolveRoutes(fs.readFileSync(path.join(from, "introduction.md"), "utf8")),
  );
  write(path.join(textTo, lesson, "introduction.mdx"), introduction.mdx);
  for (const image of introduction.images) images.add(image);
  for (const text of introduction.notes) note(text);
  names.set(lesson, parseJsonString(/^title: (".*")$/m.exec(introduction.mdx)![1]));
  fs.cpSync(
    path.join(from, "supporting-resources.yaml"),
    path.join(textTo, lesson, "supporting-resources.yaml"),
  );
}

// --- slide decks -----------------------------------------------------------

for (const lesson of lessons) {
  const template = path.join(templates, "at_a_distance/lesson-slides", `${lesson}.html`);
  try {
    const slides = convertSlides(fs.readFileSync(template, "utf8"), names.get(lesson)!, (include) =>
      fs.readFileSync(path.join(templates, include), "utf8"),
    );
    write(path.join(textTo, lesson, "slides.html"), slides.html);
    if (slides.script) write(path.join(structureTo, lesson, "slides-script.html"), slides.script);
    for (const image of slides.images) images.add(image);
    for (const text of slides.notes) note(text);
  } catch (error) {
    throw new Error(
      `${path.relative(upstream, template)}: ${error instanceof Error ? error.message : String(error)}`,
      {
        cause: error,
      },
    );
  }
}

// --- delivery guide --------------------------------------------------------
// The guide is prose in a Django template. Its small HTML vocabulary maps
// onto Markdown and the two components the lesson text already uses.

interface Element {
  tag: string;
  attrs: Record<string, string>;
  children: (Element | string)[];
}

/** The children of an element that holds only elements, no loose text. */
function elementsOf(parent: Element): Element[] {
  return parent.children.map((child) => {
    if (typeof child === "string") {
      throw new TypeError(`delivery guide: unexpected text in <${parent.tag}>: ${child}`);
    }
    return child;
  });
}

function parseHtml(html: string): Element {
  const root: Element = { tag: "root", attrs: {}, children: [] };
  const stack = [root];
  for (const token of html.matchAll(/<(\/?)([a-z0-9]+)((?:\s+[a-z-]+="[^"]*")*)\s*>|([^<]+)/g)) {
    const [, closing, tag, rawAttrs, text] = token;
    if (text !== undefined) {
      if (text.trim() !== "") stack.at(-1)!.children.push(text);
    } else if (closing) {
      if (stack.pop()!.tag !== tag) throw new Error(`delivery guide: unbalanced </${tag}>`);
    } else {
      const element: Element = {
        tag: tag,
        attrs: Object.fromEntries(
          Array.from(rawAttrs.matchAll(/([a-z-]+)="([^"]*)"/g), (m) => [m[1], m[2]]),
        ),
        children: [],
      };
      stack.at(-1)!.children.push(element);
      stack.push(element);
    }
  }
  if (stack.length !== 1) throw new Error("delivery guide: unclosed element");
  return root;
}

/** Text as written, one source line per line, as the Markdown content is. */
function inline(children: Element["children"]): string {
  const text = children
    .map((child) => {
      if (typeof child === "string") {
        if (/[{<*_[\]]/.test(child)) throw new Error(`delivery guide: needs escaping: ${child}`);
        return child;
      }
      if (child.tag === "strong") return `**${inline(child.children)}**`;
      if (child.tag === "a") return `[${inline(child.children)}](${child.attrs.href})`;
      throw new Error(`delivery guide: unknown inline element <${child.tag}>`);
    })
    .join("");
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");
}

function blocks(children: Element["children"]): string {
  return children
    .map((child) => {
      if (typeof child === "string") throw new Error(`delivery guide: loose text: ${child}`);
      const { tag, attrs } = child;
      if (tag === "p") return inline(child.children);
      if (tag === "h2" || tag === "h3") {
        // the ids are link targets, and not all are what a slugger would give
        return attrs.id
          ? `<${tag} id="${attrs.id}">${inline(child.children)}</${tag}>`
          : `${"#".repeat(Number(tag[1]))} ${inline(child.children)}`;
      }
      if (tag === "ul") {
        return child.children
          .map((item) => {
            if (typeof item === "string" || item.tag !== "li") {
              throw new Error("delivery guide: list holds something other than items");
            }
            return `- ${inline(item.children).replaceAll("\n", "\n  ")}`;
          })
          .join("\n");
      }
      if (tag === "details") {
        const [summary, ...body] = elementsOf(child);
        if (summary?.tag !== "summary") throw new Error("delivery guide: details has no summary");
        const title = inline(summary.children).replaceAll('"', "&quot;");
        return `<Panel type="general" title="${title}">\n\n${blocks(body)}\n\n</Panel>`;
      }
      if (tag === "div" && attrs.class === "boxed-text-content") return blocks(child.children);
      if (tag === "div" && attrs.class?.startsWith("alert alert-")) {
        const type = attrs.class.replace("alert alert-", "");
        return `<Callout type="${type}">\n\n${inline(child.children)}\n\n</Callout>`;
      }
      throw new Error(`delivery guide: unknown block element <${tag}>`);
    })
    .join("\n\n");
}

/** The table of contents: a nested list of links to the guide's headings. */
function contents(list: Element, indent = ""): string {
  return elementsOf(list)
    .map((item) => {
      const [link, nested] = elementsOf(item);
      const line = `${indent}- [${inline(link.children)}](${link.attrs.href})`;
      return nested ? `${line}\n${contents(nested, `${indent}  `)}` : line;
    })
    .join("\n");
}

const guide = fs.readFileSync(path.join(templates, "at_a_distance/delivery-guide.html"), "utf8");
const guideTitle = /\{% block title %\}\s*(.*?)\s*\{% endblock title %\}/s.exec(guide)![1];
const [, guideBody, guideContents] =
  /\{% block content_container %\}\s*<div class="[^"]*">(.*)<\/div>\s*<div class="[^"]*">\s*<div id="sticky-sidebar"[^>]*>\s*<h2[^>]*>.*?<\/h2>(.*)<\/div>\s*<\/div>\s*\{% endblock content_container %\}/s.exec(
    guide,
  )!;
write(
  path.join(textTo, "delivery-guide.mdx"),
  `---\ntitle: ${JSON.stringify(guideTitle)}\n---\n\n${blocks(parseHtml(guideBody).children)}\n`,
);
write(
  path.join(textTo, "delivery-guide-contents.mdx"),
  `${contents(elementsOf(parseHtml(guideContents))[0])}\n`,
);

// --- images ----------------------------------------------------------------

for (const image of images) {
  const to = path.join(assets, image);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(path.join(upstream, "static", image), to);
}

console.log(
  `ported ${lessons.length} lessons (introduction, supporting resources, slides), the delivery guide and ${images.size} images`,
);
for (const [text, count] of notes) console.log(`  ${count} x ${text}`);
