// Writes the English gettext catalogue (src/locale/en/LC_MESSAGES/django.po),
// the source Crowdin translates, from the msgids the code uses:
//
//   - literal msgids in `_("…")`, `t(locale, "…")` and `msg("…")` calls
//   - the browser scripts' strings (src/lib/client-strings.ts)
//   - the printables' option labels (src/data/resources.json)
//
// A msgid in ALIASES (src/lib/msgids.ts) is written as upstream's, so the
// translations Crowdin already holds stay attached to it.
//
//   pnpm run i18n:extract           rewrite the catalogue
//   pnpm run i18n:extract --check   fail if it is out of date (pnpm run check)

import fs from "node:fs";
import path from "node:path";
import resources from "../src/data/resources.json" with { type: "json" };
import { CLIENT_STRINGS } from "../src/lib/client-strings.ts";
import { parseJsonString } from "../src/lib/guards.ts";
import { ALIASES } from "../src/lib/msgids.ts";

const CATALOGUE = path.resolve("src/locale/en/LC_MESSAGES/django.po");

// a string literal: double or single quoted, or a template with no ${}
const LITERAL = String.raw`("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|\`[^\`$]*\`)`;
const CALLS = [
  new RegExp(String.raw`(?<![\w.])(?:_|msg)\(\s*${LITERAL}\s*[,)]`, "g"),
  new RegExp(String.raw`(?<![\w.])t\(\s*[\w.]+(?: as \w+)?\s*,\s*${LITERAL}\s*[,)]`, "g"),
];

function walk(dir: string): string[] {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory()
        ? walk(path.join(dir, entry.name))
        : /\.(ts|astro)$/.test(entry.name)
          ? [path.join(dir, entry.name)]
          : [],
    );
}

const unquote = (literal: string): string =>
  literal.startsWith("`")
    ? literal.slice(1, -1)
    : parseJsonString(
        literal.startsWith("'")
          ? `"${literal
              .slice(1, -1)
              .replaceAll(String.raw`\'`, "'")
              .replaceAll('"', String.raw`\"`)}"`
          : literal,
      );

/** Each msgid, with the files that use it, in a stable order. */
const found = new Map<string, Set<string>>();
const add = (msgid: string, where: string) => {
  const key = ALIASES[msgid] ?? msgid;
  if (!found.has(key)) found.set(key, new Set());
  found.get(key)!.add(where);
};

const sources = walk(path.resolve("src"))
  .filter((file) => !file.includes(`${path.sep}content${path.sep}`))
  .toSorted();
for (const file of sources) {
  const text = fs.readFileSync(file, "utf8");
  const where = path.relative(process.cwd(), file);
  for (const pattern of CALLS) {
    for (const match of text.matchAll(pattern)) add(unquote(match[1]), where);
  }
}
for (const msgid of Object.values(CLIENT_STRINGS).flat()) add(msgid, "src/lib/client-strings.ts");
for (const resource of resources) {
  for (const option of resource.options) {
    add(option.label, "src/data/resources.json");
    for (const value of option.values) add(value.label, "src/data/resources.json");
  }
}

const quote = (text: string) =>
  `"${text.replaceAll("\\", "\\\\").replaceAll('"', '\\"').replaceAll("\n", "\\n")}"`;

const catalogue =
  [
    [
      'msgid ""',
      'msgstr ""',
      '"Project-Id-Version: cs-unplugged\\n"',
      '"Language: en\\n"',
      '"MIME-Version: 1.0\\n"',
      '"Content-Type: text/plain; charset=UTF-8\\n"',
      '"Content-Transfer-Encoding: 8bit\\n"',
      '"Plural-Forms: nplurals=2; plural=(n != 1);\\n"',
    ].join("\n"),
    ...Array.from(found, ([msgid, files]) =>
      [
        ...Array.from(files, (file) => `#: ${file}`),
        ...(msgid.includes("%(") ? ["#, python-format"] : []),
        `msgid ${quote(msgid)}`,
        'msgstr ""',
      ].join("\n"),
    ),
  ].join("\n\n") + "\n";

if (process.argv.includes("--check")) {
  if (fs.readFileSync(CATALOGUE, "utf8") !== catalogue) {
    console.error(
      `${path.relative(process.cwd(), CATALOGUE)} is out of date: run pnpm run i18n:extract`,
    );
    process.exit(1);
  }
} else {
  fs.writeFileSync(CATALOGUE, catalogue);
  console.log(`wrote ${found.size} msgids to ${path.relative(process.cwd(), CATALOGUE)}`);
}
