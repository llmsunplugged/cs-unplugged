// One-off port of the Django site's translations (uccser/cs-unplugged) into
// this repo's content tree. It leaves the English topic text alone and ports
// only the translations whose English is already ported, so it can be re-run
// after the English is edited. Also ports every locale's printable
// names and descriptions (resources/content/<locale>/<slug>.md, English
// included) to src/content/<locale>/resources/<slug>.mdx, and the interface
// strings (locale/<locale>/LC_MESSAGES/django.po) to src/locale/.
//
// Crowdin owns the locale directories once it syncs with this repository
// (crowdin.yml), so this is for seeding them, and for nothing after that.
//
//   pnpm run port:translations <path to upstream csunplugged/ dir>

import fs from "node:fs";
import path from "node:path";
import { parsePo } from "../src/lib/po.ts";
import { translateGeneral } from "./translate-general.ts";
import { vertoToMdx } from "./verto.ts";

const [upstreamArg] = process.argv.slice(2);
if (!upstreamArg) {
  console.error("usage: pnpm run port:translations <upstream csunplugged dir>");
  process.exit(1);
}

const upstream = path.resolve(upstreamArg);
const content = path.resolve("src/content");
const assets = path.resolve("src/assets");

// upstream's directory names, which are also this repo's (see lib/content.ts)
const LOCALES = ["de", "es", "fr", "mi", "zh_Hans"];

// upstream typos that stop a file converting, as [file, wrong, right]
const FIXES: [string, string, string][] = [
  [
    "topics/content/zh_Hans/binary-numbers/curriculum-integrations/binary-art.md",
    '名字"Daniel"。',
    "名字“Daniel”。",
  ],
];

const images = new Set<string>();
const skipped: string[] = [];
let converted = 0;
let copied = 0;

function walk(dir: string): string[] {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)],
    );
}

function write(to: string, text: string) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, text);
}

function port(from: string, to: string) {
  if (!from.endsWith(".md")) {
    write(to, fs.readFileSync(from, "utf8"));
    copied += 1;
    return;
  }
  try {
    const text = FIXES.reduce(
      (fixed, [file, wrong, right]) =>
        path.relative(upstream, from) === file ? fixed.replace(wrong, right) : fixed,
      fs.readFileSync(from, "utf8"),
    );
    const result = vertoToMdx(text);
    write(to.replace(/\.md$/, ".mdx"), result.mdx);
    for (const image of result.images) images.add(image);
    converted += 1;
  } catch (error) {
    throw new Error(
      `${path.relative(upstream, from)}: ${error instanceof Error ? error.message : String(error)}`,
      {
        cause: error,
      },
    );
  }
}

const english = (relative: string) => path.join(content, "en", relative.replace(/\.md$/, ".mdx"));

// topics: a translation of a file that isn't ported (an unported topic, or
// one upstream has since removed) is left behind
for (const locale of LOCALES) {
  const from = path.join(upstream, "topics/content", locale);
  fs.rmSync(path.join(content, locale), { recursive: true, force: true });
  for (const file of walk(from)) {
    const relative = path.relative(from, file);
    if (fs.existsSync(english(relative))) port(file, path.join(content, locale, relative));
    else skipped.push(`${locale}/${relative}`);
  }
}

// printables: every locale, English too, since resources.json holds only
// what the PDF generator needs
for (const locale of ["en", ...LOCALES]) {
  const from = path.join(upstream, "resources/content", locale);
  for (const file of fs.readdirSync(from).filter((name) => name.endsWith(".md"))) {
    port(path.join(from, file), path.join(content, locale, "resources", file));
  }
}

for (const image of images) {
  const to = path.join(assets, image);
  if (fs.existsSync(to)) continue;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(path.join(upstream, "static", image), to);
}

// interface strings, as Crowdin writes them; the English catalogue is
// this site's own (scripts/extract-strings.ts)
const catalogues = new Map<string, string>();
for (const locale of LOCALES) {
  const file = `${locale}/LC_MESSAGES/django.po`;
  const text = fs.readFileSync(path.join(upstream, "locale", file), "utf8");
  write(path.resolve("src/locale", file), text);
  catalogues.set(locale, text);
}

// general pages: upstream's were templates, translated in the .po files
const general = path.join(content, "en/general");
const coverage: string[] = [];
for (const locale of LOCALES) {
  const catalogue = parsePo(catalogues.get(locale)!);
  for (const file of fs.readdirSync(general)) {
    const result = translateGeneral(fs.readFileSync(path.join(general, file), "utf8"), catalogue);
    if (result.translated === 0) continue;
    // the raw links among the components; MDX links are localised at render
    const prefix = `/${locale.toLowerCase().replace("_", "-")}/`;
    write(
      path.join(content, locale, "general", file),
      result.mdx.replaceAll('href="/en/', `href="${prefix}`),
    );
    coverage.push(`${locale}/${file} ${result.translated}/${result.total}`);
  }
}

console.log(
  `converted ${converted} Markdown files to MDX, copied ${copied} other files and ${images.size} images`,
);
console.log("general pages (blocks translated):", coverage);
if (skipped.length > 0) console.log(`skipped ${skipped.length} with no English page:`, skipped);
