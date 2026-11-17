// Translates a general page's English MDX from a gettext catalogue. Upstream's
// general pages were Django templates, one {% blocktrans %} per paragraph, so
// their translations are .po entries, not content files; the English MDX
// keeps each paragraph's wording. A block (paragraph, heading, list item)
// whose text is a msgid becomes its translation; any other block, and every
// component, stays as it is. Pure functions only: scripts/port-translations.ts
// does the file handling.

import { parseJsonString } from "../src/lib/guards.ts";
import type { Catalogue } from "../src/lib/po.ts";

const ENTITIES: Record<string, string> = {
  amp: "&",
  nbsp: " ",
  quot: '"',
  "#39": "'",
  lt: "<",
  gt: ">",
};

const decode = (text: string) =>
  text.replaceAll(/&(#?\w+);/g, (whole, name: string) => ENTITIES[name] ?? whole);

/** The words of a block, without markup, for comparing a block to a msgid. */
export function plain(text: string): string {
  return decode(
    text
      .replaceAll(/<br\s*\/?>/g, " ")
      .replaceAll(/<[^>]+>/g, "")
      .replaceAll(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replaceAll(/^\s*(#+|[-*]|\d+\.)\s+/gm, "")
      .replaceAll(/[*_`\\]/g, ""),
  )
    .replaceAll(/[‘’]/g, "'")
    .replaceAll(/[“”]/g, '"')
    .replaceAll(/\s+/g, " ")
    .trim();
}

const escape = (text: string) =>
  text.replaceAll("{", String.raw`\{`).replaceAll("<", String.raw`\<`);

/** A translation's HTML as Markdown, its links pointing where the English block's did. */
function toMarkdown(html: string, links: string[]): string {
  let link = 0;
  return decode(
    html
      .replaceAll(/\s*<\/?p>\s*/g, "\n\n")
      .replaceAll(/\s*<\/?ul>\s*/g, "\n\n")
      .replaceAll(/\s*<li>\s*/g, "\n- ")
      .replaceAll(/\s*<\/li>\s*/g, "")
      .replaceAll(/<br\s*\/?>/g, "\u0000")
      .replaceAll(/<\/?(strong|b)>/g, "**")
      .replaceAll(/<\/?(em|i)>/g, "*")
      .replaceAll(/<a\s[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/g, (_, href: string, text: string) => {
        const to = links[link++] ?? href;
        return `\u0001${text}\u0002${to}\u0003`;
      })
      .replaceAll(/<[^>]+>/g, ""),
  )
    .split("\n")
    .map((line) => escape(line.trim()))
    .join("\n")
    .replaceAll("\u0000", "<br />")
    .replaceAll("\u0001", "[")
    .replaceAll("\u0002", "](")
    .replaceAll("\u0003", ")")
    .replaceAll(/\n{3,}/g, "\n\n")
    .trim();
}

/** The targets of a block's links, Markdown and HTML, in order. */
const links = (block: string) =>
  Array.from(block.matchAll(/\]\(([^)]*)\)|href="([^"]*)"/g), (m) => m[1] ?? m[2]);

export interface Translation {
  mdx: string;
  /** Blocks translated, and blocks there were to translate. */
  translated: number;
  total: number;
}

export function translateGeneral(english: string, catalogue: Catalogue): Translation {
  const byText = new Map(Array.from(catalogue, ([msgid, text]) => [plain(msgid), text]));
  const translate = (block: string) => byText.get(plain(block));
  let translated = 0;
  let total = 0;

  const [, frontmatter = "", body = english] =
    /^(---\n[\s\S]*?\n---\n)([\s\S]*)$/.exec(english) ?? [];
  const title = /^title: (".*")$/m.exec(frontmatter)?.[1];
  const translatedTitle = title && translate(parseJsonString(title));
  const head =
    title && translatedTitle
      ? frontmatter.replace(
          title,
          // a line break between Chinese characters joins them without a space
          JSON.stringify(
            plain(
              translatedTitle.replaceAll(/(\p{Script=Han})<br\s*\/?>(?=\p{Script=Han})/gu, "$1"),
            ),
          ),
        )
      : frontmatter;

  const blocks = body.split(/(\n\s*\n)/).map((block) => {
    // components and blank separators are kept as they are
    if (!block.trim() || /^\s*<[A-Z]/.test(block)) return block;
    total += 1;
    const whole = translate(block);
    if (whole) {
      translated += 1;
      const prefix = /^\s*(#+\s|[-*]\s|\d+\.\s)?/.exec(block)![0];
      return prefix + toMarkdown(whole, links(block)) + /\s*$/.exec(block)![0];
    }
    // a list whose items are msgids of their own
    const lines = block.split("\n");
    const each = lines.map(translate);
    if (lines.length > 1 && each.every(Boolean)) {
      translated += 1;
      return (
        lines
          .map(
            (line, i) => /^\s*([-*]\s|\d+\.\s)?/.exec(line)![0] + toMarkdown(each[i]!, links(line)),
          )
          .join("\n") + /\s*$/.exec(block)![0]
      );
    }
    return block;
  });

  return { mdx: head + blocks.join(""), translated, total };
}
