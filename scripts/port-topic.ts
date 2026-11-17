// One-off port of a topic from the Django site (uccser/cs-unplugged) into
// this repo's content tree. The tree keeps upstream's layout, structure YAML
// beside per-locale text, so the Crowdin mapping carries over.
//
//   pnpm run port <path to upstream csunplugged/ dir> <topic-slug>...

import fs from "node:fs";
import path from "node:path";
import { vertoToMdx } from "./verto.ts";

const [upstreamArg, ...topics] = process.argv.slice(2);
if (!upstreamArg || topics.length === 0) {
  console.error("usage: pnpm run port <upstream csunplugged dir> <topic-slug>...");
  process.exit(1);
}

const upstream = path.resolve(upstreamArg);
const upstreamContent = path.join(upstream, "topics/content");
const content = path.resolve("src/content");
const assets = path.resolve("src/assets");
const locale = "en";

// structure and text shared by every topic
const SHARED = [
  "age-groups.yaml",
  "classroom-resources.yaml",
  "curriculum-areas.yaml",
  "learning-outcomes.yaml",
  "programming-challenges-structure.yaml",
  "programming-challenges-structure-difficulties.yaml",
  "programming-challenges-structure-languages.yaml",
  "programming-reminders-python.md",
  "programming-reminders-block-based.md",
  "glossary",
];

const images = new Set<string>();
const notes = new Map<string, number>();
let converted = 0;
let copied = 0;

function walk(dir: string): string[] {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)],
    );
}

function port(from: string, to: string) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (!from.endsWith(".md")) {
    fs.copyFileSync(from, to);
    copied += 1;
    return;
  }
  try {
    const result = vertoToMdx(fs.readFileSync(from, "utf8"));
    fs.writeFileSync(to.replace(/\.md$/, ".mdx"), result.mdx);
    for (const image of result.images) images.add(image);
    for (const note of result.notes) notes.set(note, (notes.get(note) ?? 0) + 1);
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

function portTree(relative: string) {
  for (const root of ["structure", locale]) {
    const from = path.join(upstreamContent, root, relative);
    if (!fs.existsSync(from)) continue;
    const files = fs.statSync(from).isDirectory() ? walk(from) : [from];
    for (const file of files) port(file, path.join(content, path.relative(upstreamContent, file)));
  }
}

for (const shared of SHARED) portTree(shared);
for (const topic of topics) portTree(topic);

// structure.yaml lists every upstream topic: keep its shape, list only the
// topics ported so far
const structurePath = path.join(content, "structure/structure.yaml");
const ported = new Set(
  fs
    .readdirSync(path.join(content, "structure"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name),
);
const upstreamStructure = fs.readFileSync(
  path.join(upstreamContent, "structure/structure.yaml"),
  "utf8",
);
fs.writeFileSync(
  structurePath,
  upstreamStructure.replaceAll(/^ {2}- ([a-z-]+)\n/gm, (line, slug: string) =>
    ported.has(slug) ? line : "",
  ),
);

// topic icons are named in the structure YAML, not in the Markdown
for (const topic of topics) {
  const yaml = fs.readFileSync(
    path.join(upstreamContent, "structure", topic, `${topic}.yaml`),
    "utf8",
  );
  const icon = /^icon:\s*(\S+)/m.exec(yaml)?.[1];
  if (icon) images.add(icon);
}

for (const image of images) {
  const to = path.join(assets, image);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(path.join(upstream, "static", image), to);
}

console.log(
  `converted ${converted} Markdown files to MDX, copied ${copied} other files and ${images.size} images`,
);
for (const [note, count] of notes) console.log(`  ${count} x ${note}`);
