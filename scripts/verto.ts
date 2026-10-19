// Converts the upstream Markdown (with verto tags) into MDX. Pure functions
// only: scripts/port-topic.ts does the file handling.

export interface Conversion {
  /** MDX source, with a frontmatter block when the file opened with an H1. */
  mdx: string;
  /** `file-path` values of every image the file references. */
  images: string[];
  /** Things the conversion changed beyond the tag swap, for the port report. */
  notes: string[];
}

// upstream typos, mapped to the type they were meant to be
const PANEL_TYPE_FIXES: Record<string, string> = { teachering: "teaching" };

// Django `{% url %}`-style link targets, as verto resolves them
const NAMED_ROUTES: Record<string, (...args: string[]) => string> = {
  "resources:resource": (slug) => `/en/resources/${slug}/`,
  "topics:topic": (topic) => `/en/topics/${topic}/`,
  "topics:topic_whats_it_all_about": (topic) => `/en/topics/${topic}/whats-it-all-about/`,
  "topics:lesson": (topic, lesson) => `/en/topics/${topic}/${lesson}/`,
  "topics:programming_challenge": (topic, challenge) =>
    `/en/topics/${TOPIC_RENAMES[topic!] ?? topic}/programming/${challenge}/`,
};

// links upstream never updated after a topic changed its slug
const TOPIC_RENAMES: Record<string, string> = { "unplugged-programming": "kidbots" };

// stands in for a panel's opening tag until its title headings are read
const PENDING = "\u0001";

const FENCE = /^(\s*)(`{3,})\s*([\w:-]*)\s*$/;
const TAG = /^(\s*)\{([a-z-]+)((?:\s+[a-z-]+="[^"]*")*|\s+end)\s*\}\s*$/;
const HEADING = /^\s*(#{1,6})\s+(.*?)\s*$/;

function parseArgs(raw: string): Record<string, string> {
  return Object.fromEntries(
    Array.from(raw.matchAll(/([a-z-]+)="([^"]*)"/g), (m) => [m[1]!, m[2]!]),
  );
}

function attr(name: string, value: string | undefined): string {
  return value === undefined ? "" : ` ${name}="${value.replaceAll('"', "&quot;")}"`;
}

/** Escape the characters MDX reads as JSX or expressions, outside code spans. */
function escapeProse(line: string): string {
  return line
    .split(/(`+[^`]*`+)/)
    .map((part, i) =>
      i % 2 === 1
        ? part
        : part
            .replaceAll(/<br\s*\/?>/g, "\u0000")
            .replaceAll("<", String.raw`\<`)
            .replaceAll("{", String.raw`\{`)
            .replaceAll("\u0000", "<br />"),
    )
    .join("");
}

function inlineTags(line: string, images: string[]): string {
  return line
    .replaceAll(/\{image-inline((?:\s+[a-z-]+="[^"]*")*)\s*\}/g, (_, raw: string) => {
      const args = parseArgs(raw);
      images.push(args["file-path"]!);
      return `<InlineImage${attr("src", args["file-path"])}${attr("alt", args.alt)} />`;
    })
    .replaceAll(
      /\{glossary-link term="([^"]*)"\}(.*?)\{glossary-link end\}/g,
      (_, term: string, text: string) => `<GlossaryLink term="${term}">${text}</GlossaryLink>`,
    );
}

function namedRoutes(line: string, notes: string[]): string {
  // either quote, and an optional query string after the arguments
  return line.replaceAll(
    /\]\((['"])([a-z_:]+)\1((?:\s+(['"])[^'"]*\4)+)(\?[^)\s]*)?\)/g,
    (whole, _quote, route: string, raw: string, _argQuote, query = "") => {
      const resolve = NAMED_ROUTES[route];
      if (!resolve) throw new Error(`unknown named route in link: ${whole}`);
      notes.push(`named route ${route} resolved to a path`);
      const args = Array.from(raw.matchAll(/['"]([^'"]*)['"]/g), (m) => m[1]!);
      return `](${resolve(...args)}${query as string})`;
    },
  );
}

/** A block tag whose arguments run over several lines becomes one line. */
function joinSplitTags(lines: string[]): string[] {
  const joined: string[] = [];
  let open = false;
  for (const line of lines) {
    if (open) {
      joined[joined.length - 1] += ` ${line.trim()}`;
      open = !line.includes("}");
    } else {
      joined.push(line);
      open = /^\s*\{[a-z-]+\s[^}]*$/.test(line);
    }
  }
  if (open) throw new Error("unterminated verto tag");
  return joined;
}

export function vertoToMdx(source: string): Conversion {
  const lines = joinSplitTags(source.replaceAll("\r\n", "\n").split("\n"));
  const out: string[] = [];
  const images: string[] = [];
  const notes: string[] = [];
  let title: string | undefined;
  let fence: string | undefined;
  // inside a captioned image, whose caption runs to {image end}
  let caption = false;
  // each open panel still waiting on its title (and subtitle) headings
  const panels: {
    at: number;
    indent: string;
    type: string;
    needsSubtitle: boolean;
    title?: string;
    subtitle?: string;
  }[] = [];

  const closePanelHeader = () => {
    const panel = panels.at(-1);
    if (!panel || out[panel.at] !== PENDING) return;
    out[panel.at] =
      `${panel.indent}<Panel type="${panel.type}"${attr("title", panel.title)}${attr("subtitle", panel.subtitle)}>`;
  };

  for (const [index, original] of lines.entries()) {
    let line = original;
    const fenceMatch = FENCE.exec(line);
    if (fence) {
      if (fenceMatch && fenceMatch[2]!.length >= fence.length && !fenceMatch[3]) fence = undefined;
      out.push(line);
      continue;
    }
    if (fenceMatch) {
      fence = fenceMatch[2]!;
      // shiki knows this grammar only as "python"
      // and verto's "scratch:" takes options none of the content passes
      const lang = fenceMatch[3]!.replace(/^python3?$/i, "python").replace(/^scratch:$/, "scratch");
      out.push(lang === fenceMatch[3] ? line : `${fenceMatch[1]}${fence}${lang}`);
      continue;
    }

    // python-markdown reads "#Title" as a heading; CommonMark needs the space
    const spaced = line.replace(/^(\s*#{1,6})(?=[^#\s])/, "$1 ");
    if (spaced !== line) notes.push("heading given the space CommonMark needs after its #s");
    line = spaced;
    const heading = HEADING.exec(line);
    const panel = panels.at(-1);
    if (heading && panel && out[panel.at] === PENDING) {
      if (heading[1] === "#" && panel.title === undefined) {
        panel.title = heading[2];
        if (!panel.needsSubtitle) closePanelHeader();
        continue;
      }
      if (heading[1] === "##" && panel.needsSubtitle && panel.subtitle === undefined) {
        panel.subtitle = heading[2];
        closePanelHeader();
        continue;
      }
    }
    if (
      heading?.[1] === "#" &&
      title === undefined &&
      panels.length === 0 &&
      out.every((l) => l.trim() === "")
    ) {
      title = heading[2];
      out.length = 0;
      continue;
    }

    // authors' notes to each other, never rendered
    if (/^\s*\{comment\s[^}]*\}\s*$/.test(line)) continue;

    const tag = TAG.exec(line);
    if (tag) {
      const [, indent, name, raw] = tag as unknown as [string, string, string, string];
      const args = parseArgs(raw);
      if (name === "panel" && raw.trim() === "end") {
        closePanelHeader();
        if (!panels.pop()) throw new Error(`line ${index + 1}: {panel end} without a panel`);
        out.push(`${indent}</Panel>`);
      } else if (name === "panel") {
        const type = PANEL_TYPE_FIXES[args.type!] ?? args.type!;
        if (type !== args.type) notes.push(`panel type "${args.type}" read as "${type}"`);
        panels.push({ at: out.length, indent, type, needsSubtitle: args.subtitle === "true" });
        out.push(PENDING);
      } else if (name === "image" && raw.trim() === "end") {
        if (!caption) throw new Error(`line ${index + 1}: {image end} without a captioned image`);
        caption = false;
        out.push(`${indent}</Figure>`);
      } else if (name === "image") {
        images.push(args["file-path"]!);
        const open = `${indent}<Figure${attr("src", args["file-path"])}${attr("alt", args.alt)}${attr("align", args.alignment ?? args.align)}`;
        if (args.caption === "true") {
          caption = true;
          out.push(`${open}>`);
        } else {
          out.push(`${open} />`);
        }
      } else if (name === "iframe") {
        out.push(`${indent}<Embed${attr("src", args.link)} />`);
      } else if (name === "video") {
        out.push(`${indent}<Video${attr("url", args.url)} />`);
      } else {
        throw new Error(`line ${index + 1}: unknown verto tag {${name}}`);
      }
      continue;
    }

    if (line.trim() !== "") closePanelHeader();
    // a consumed heading leaves its blank lines behind
    if (line.trim() === "" && out.at(-1)?.trim() === "") continue;
    const converted = namedRoutes(inlineTags(line, images), notes);
    if (/\{[a-z-]+(\s|\})/.test(converted.replaceAll(/`[^`]*`/g, ""))) {
      throw new Error(`line ${index + 1}: unconverted verto tag in: ${line}`);
    }
    // the inline tags are JSX now, so only the rest of the line needs escaping
    out.push(
      converted
        .split(/(<InlineImage[^>]*\/>|<\/?GlossaryLink[^>]*>)/)
        .map((part, i) => (i % 2 === 1 ? part : escapeProse(part)))
        .join(""),
    );
  }

  if (caption) throw new Error("unterminated captioned {image}");
  if (fence) throw new Error("unterminated code fence");
  if (panels.length > 0) throw new Error("unterminated {panel}");

  const body = out.join("\n").replace(/^\n+/, "").replace(/\n+$/, "\n");
  const frontmatter = title === undefined ? "" : `---\ntitle: ${JSON.stringify(title)}\n---\n\n`;
  return { mdx: frontmatter + body, images, notes };
}
