// Fills the gitignored parts of public/ before a dev server or a build.

import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import pyodide from "pyodide/package.json" with { type: "json" };

// The Pyodide runtime, so the site serves it from its own origin (school
// network filters block the public CDNs). Its version is in the path because
// public/_headers has browsers keep it for a year.
const PYODIDE = [
  "pyodide.mjs",
  "pyodide.asm.mjs",
  "pyodide.asm.wasm",
  "python_stdlib.zip",
  "pyodide-lock.json",
];
const pyodideFrom = path.dirname(createRequire(import.meta.url).resolve("pyodide/package.json"));
fs.rmSync("public/pyodide", { recursive: true, force: true });
const pyodideTo = path.resolve("public/pyodide", pyodide.version);
fs.mkdirSync(pyodideTo, { recursive: true });
for (const file of PYODIDE)
  fs.copyFileSync(path.join(pyodideFrom, file), path.join(pyodideTo, file));

// Blockly's cursors and icons, for the same reason.
const blocklyFrom = path.dirname(createRequire(import.meta.url).resolve("blockly"));
fs.cpSync(path.join(blocklyFrom, "media"), path.resolve("public/blockly-media"), {
  recursive: true,
  filter: (file) => !file.endsWith(".mp3"),
});

// The printables. They are served from a bucket and must stay out of a
// deployed build. LOCAL_PRINTABLES (set by `pnpm run dev` and `build:local`)
// copies the PDFs that scripts/printables/generate.py wrote to out/ into the
// path the Django site used, so downloads work without the bucket.
const printablesTo = path.resolve("public/static");
fs.rmSync(printablesTo, { recursive: true, force: true });
if (process.env.LOCAL_PRINTABLES && fs.existsSync("out/resources")) {
  fs.cpSync("out/resources", path.join(printablesTo, "resources/en"), { recursive: true });
}

// The slides and speaker-notes PDFs of the "at a distance" lessons, which
// scripts/at-a-distance-pdfs.ts wrote to out/: the same bucket, under slides/.
if (process.env.LOCAL_PRINTABLES && fs.existsSync("out/slides")) {
  fs.cpSync("out/slides", path.join(printablesTo, "resources/slides"), { recursive: true });
}

// The notices the third-party licences ask to be kept with the code and fonts
// the site serves.
const licences = [
  "LICENCE-THIRD-PARTY",
  "src/assets/fonts/CSUnplugged-Headings-LICENSE.txt",
  ...fs
    .readdirSync("third-party-licences")
    .toSorted()
    .map((file) => `third-party-licences/${file}`),
];
fs.writeFileSync(
  "public/third-party-licences.txt",
  licences
    .map(
      (file) => `${"=".repeat(80)}\n${file}\n${"=".repeat(80)}\n\n${fs.readFileSync(file, "utf8")}`,
    )
    .join("\n\n"),
);
