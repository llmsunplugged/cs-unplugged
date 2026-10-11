// Converts an "at a distance" slide deck from a Django template into a plain
// HTML fragment of reveal.js <section>s. Pure functions only:
// scripts/port-at-a-distance.ts does the file handling.
//
// The decks use four template tags and no translation tags:
//   {% load %}             dropped
//   {% static 'x' %}       becomes the bare path x, which the deck page
//                          resolves to the built asset (src/lib/at-a-distance.ts)
//   {% include "x" %}      replaced by the included template, with its
//                          `with` arguments applied
//   {% comment %}          dropped, as Django drops it
// An included template may also use {{ variable }}, {% if variable %} and
// {% read_static_file 'x' %}; the last becomes a marker comment the deck page
// swaps for the file, so an inlined SVG is not repeated in every translation.

export interface SlidesConversion {
  /** The deck's slides, as an HTML fragment. */
  html: string;
  /** The template's own <script> blocks, which are language-neutral. */
  script: string;
  /** Every static file the deck references. */
  images: string[];
  /** Things the conversion changed beyond the tag swap, for the port report. */
  notes: string[];
}

/** The marker a deck page swaps for the contents of a static file. */
export const staticFileMarker = (file: string) => `<!-- static-file: ${file} -->`;

const INCLUDE = /\{%\s*include\s+"([^"]+)"(?:\s+with\s+([^%]*?))?\s*%\}/g;

function parseWith(raw: string | undefined): Record<string, string | boolean> {
  return Object.fromEntries(
    Array.from((raw ?? "").matchAll(/(\w+)=(?:"([^"]*)"|(True|False))/g), (m) => [
      m[1]!,
      m[2] ?? m[3] === "True",
    ]),
  );
}

/** An included template, rendered with the arguments of its include tag. */
function renderInclude(source: string, context: Record<string, string | boolean>): string {
  return source
    .replaceAll(/\{%\s*load\s[^%]*%\}\n*/g, "")
    .replaceAll(/\{%\s*if\s+(\w+)\s*%\}([\s\S]*?)\{%\s*endif\s*%\}/g, (_, name: string, body) =>
      context[name] ? (body as string) : "",
    )
    .replaceAll(/\{\{\s*(\w+)\s*\}\}/g, (_, name: string) => {
      const value = context[name];
      return typeof value === "string" ? value : "";
    })
    .replaceAll(/\{%\s*read_static_file\s+'([^']+)'\s*%\}/g, (_, file: string) =>
      staticFileMarker(file),
    )
    .replace(/\n+$/, "");
}

/** The text of a slide's first heading, with its markup removed. */
function headingOf(section: string): string | undefined {
  const heading = /<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/.exec(section)?.[1];
  const text = heading
    ?.replaceAll(/<[^>]+>|&nbsp;/g, " ")
    .replaceAll(/\s+/g, " ")
    .trim();
  // some slides carry an empty heading, to hold the layout
  return text || undefined;
}

/**
 * The accessible names the templates leave out: an empty `alt` on each image,
 * and on each embedded frame the heading of its slide as a `title`. Nothing
 * here is new wording; a slide without a heading names its frame after the
 * lesson.
 */
function nameMedia(html: string, lesson: string, notes: string[]): string {
  return html
    .split(/(?=<section[\s>])/)
    .map((section) =>
      section
        .replaceAll(/<img\b(?![^>]*\balt=)/g, () => {
          notes.push('image given an empty alt=""');
          return '<img alt=""';
        })
        .replaceAll(/<iframe\b(?![^>]*\btitle=)/g, () => {
          notes.push("embedded frame titled after its slide's heading");
          const title = headingOf(section) ?? lesson;
          return `<iframe title="${title.replaceAll('"', "&quot;")}"`;
        }),
    )
    .join("");
}

/**
 * Headings a screen reader can follow, without changing how a slide looks:
 * a heading that only holds a slide's layout open (`&nbsp;`) is hidden from
 * the accessibility tree, and one that skips a level (an <h4> under an <h2>)
 * is given the level it should have as `aria-level`, keeping its element and
 * so its size. The deck page opens with the lesson's name as the <h1>.
 */
function levelHeadings(html: string, notes: string[]): string {
  let previous = { written: 1, read: 1 };
  return html.replaceAll(
    /<h([1-6])([^>]*)>([\s\S]*?)<\/h[1-6]>/g,
    (whole, digit: string, attrs: string, body: string) => {
      if (body.replaceAll("&nbsp;", "").trim() === "") {
        notes.push("empty spacer heading hidden from assistive technology");
        return whole.replace(/^<h\d/, '$& aria-hidden="true"');
      }
      const written = Number(digit);
      const read =
        written === previous.written
          ? previous.read
          : Math.min(written, previous.read + (written > previous.written ? 1 : 0));
      previous = { written, read };
      if (read === written) return whole;
      notes.push("heading that skips a level given the level it should have");
      return whole.replace(/^<h\d/, `$& aria-level="${read}"`);
    },
  );
}

export function convertSlides(
  source: string,
  /** The lesson's name, for frames on slides that have no heading. */
  lesson: string,
  /** Reads an included template by the path Django knows it by. */
  include: (template: string) => string,
): SlidesConversion {
  const images: string[] = [];
  const notes: string[] = [];

  let html = source
    .replaceAll("\r\n", "\n")
    .replaceAll(/\{%\s*load\s[^%]*%\}\n*/g, "")
    .replaceAll(/[ \t]*\{%\s*comment\s*%\}[\s\S]*?\{%\s*endcomment\s*%\}\n?/g, "")
    .replaceAll(INCLUDE, (_, template: string, raw: string | undefined) =>
      renderInclude(include(template), parseWith(raw)),
    )
    .replaceAll(/\{%\s*static\s+'([^']+)'\s*%\}/g, (_, file: string) => file);

  const left = /\{%[\s\S]*?%\}|\{\{[\s\S]*?\}\}/.exec(
    html.replaceAll(/<script>[\s\S]*?<\/script>/g, ""),
  );
  if (left) throw new Error(`unconverted template tag: ${left[0]}`);

  const scripts: string[] = [];
  html = html.replaceAll(/\n*<script>[\s\S]*?<\/script>\n*/g, (block) => {
    scripts.push(block.trim());
    return "\n";
  });
  if (scripts.length > 0) notes.push("template <script> moved beside the structure YAML");

  html = levelHeadings(nameMedia(html, lesson, notes), notes);

  for (const match of html.matchAll(/(?:src|data-background-image)="(img\/[^"]+)"/g)) {
    images.push(match[1]!);
  }
  for (const match of html.matchAll(/<!-- static-file: (\S+) -->/g)) images.push(match[1]!);

  return {
    html: `${html.trim()}\n`,
    script: scripts.length > 0 ? `${scripts.join("\n\n")}\n` : "",
    images: [...new Set(images)],
    notes,
  };
}
