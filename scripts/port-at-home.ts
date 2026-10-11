// One-off port of the "CS Unplugged at home" section from the Django site
// (uccser/cs-unplugged) into this repo's content tree, laid out as the
// topics are: structure YAML beside per-locale text.
//
//   pnpm run port:at-home <path to upstream csunplugged/ dir>

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { parse } from "yaml";
import { vertoToMdx } from "./verto.ts";

const [upstreamArg] = process.argv.slice(2);
if (!upstreamArg) {
  console.error("usage: pnpm run port:at-home <upstream csunplugged dir>");
  process.exit(1);
}

const upstream = path.resolve(upstreamArg);
const upstreamContent = path.join(upstream, "at_home/content");
const content = path.resolve("src/content");
const assets = path.resolve("src/assets");
const locale = "en";

// images the index page's templates use, which no content file names
const IMAGES = ["img/cs-unplugged-logo-at-home-white.svg"];

// upstream's step photos are straight off a phone (4032 x 3024, up to 12 MB),
// far larger than any page shows: raster images are scaled down to this width
// and keep their format
const MAX_WIDTH = 1600;

const images = new Set<string>(IMAGES);
const notes = new Map<string, number>();
let converted = 0;
let copied = 0;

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
    const result = vertoToMdx(fs.readFileSync(from, "utf8"));
    write(to.replace(/\.md$/, ".mdx"), result.mdx);
    for (const image of result.images) images.add(image);
    for (const note of result.notes) notes.set(note, (notes.get(note) ?? 0) + 1);
    converted += 1;
  } catch (error) {
    throw new Error(`${path.relative(upstream, from)}: ${(error as Error).message}`, {
      cause: error,
    });
  }
}

// structure: which activities there are, in what order, with what icon
const structureFile = path.join(upstreamContent, "structure/activities.yaml");
const { activities } = parse(fs.readFileSync(structureFile, "utf8")) as {
  activities: Record<string, { "order-number": number; icon: string }>;
};
port(structureFile, path.join(content, "structure/at-home/activities.yaml"));
for (const activity of Object.values(activities)) images.add(activity.icon);

// text: each activity's Markdown, steps and challenges
for (const slug of Object.keys(activities)) {
  const dir = path.join(upstreamContent, locale, slug);
  for (const file of fs.readdirSync(dir)) {
    port(path.join(dir, file), path.join(content, locale, "at-home", slug, file));
  }
  // steps and challenges name their images in YAML, not in the Markdown
  for (const [file, key] of [
    ["activity-steps.yaml", "image"],
    ["challenges.yaml", "image"],
  ] as const) {
    const from = path.join(dir, file);
    if (!fs.existsSync(from)) continue;
    const data = parse(fs.readFileSync(from, "utf8")) as
      | Record<string, Record<string, string>>
      | Record<string, string>[];
    for (const item of Object.values(data)) if (item[key]) images.add(item[key]);
  }
}

for (const image of images) {
  const from = path.join(upstream, "static", image);
  const to = path.join(assets, image);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (/\.(jpe?g|png)$/i.test(image)) {
    // rotate() bakes in the EXIF orientation that resizing would drop
    await sharp(from)
      .rotate()
      .resize({ width: MAX_WIDTH, withoutEnlargement: true })
      .toFile(to);
  } else {
    fs.copyFileSync(from, to);
  }
}

console.log(
  `converted ${converted} Markdown files to MDX, copied ${copied} other files and ${images.size} images`,
);
for (const [note, count] of notes) console.log(`  ${count} x ${note}`);
