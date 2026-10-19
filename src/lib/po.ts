// A gettext .po file's translations, keyed by msgid (prefixed by its
// msgctxt and \u0004 when it has one). No Vite imports, so the port scripts
// can share it.

export type Catalogue = Map<string, string>;

const unquote = (lines: string) =>
  Array.from(lines.matchAll(/"((?:[^"\\]|\\.)*)"/g), (m) => m[1]!)
    .join("")
    .replaceAll(/\\(.)/g, (_, c: string) => ({ n: "\n", t: "\t" })[c] ?? c);

/** The translated entries of a .po file; fuzzy ones are left out, as gettext does. */
export function parsePo(text: string): Catalogue {
  const catalogue: Catalogue = new Map();
  for (const entry of text.split(/\n\s*\n/)) {
    if (/^#,.*\bfuzzy\b/m.test(entry)) continue;
    const field = (name: string) => new RegExp(`^${name} ((?:".*"\\s*)+)`, "m").exec(entry)?.[1];
    const id = field("msgid");
    const str = field("msgstr") ?? field(String.raw`msgstr\[0\]`);
    if (!id || !str) continue;
    const context = field("msgctxt");
    const key = (context ? `${unquote(context)}\u0004` : "") + unquote(id);
    const value = unquote(str);
    if (key && value) catalogue.set(key, value);
  }
  return catalogue;
}
