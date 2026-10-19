// A browser script's interface strings, in the page's language (see
// src/lib/client-strings.ts). `values` fill `%(name)s` placeholders.

import type { ClientString } from "../lib/client-strings";

const strings = JSON.parse(document.querySelector("#ui-strings")?.textContent ?? "{}") as Partial<
  Record<ClientString, string>
>;

export const ui = (msgid: ClientString, values: Record<string, string | number> = {}) =>
  (strings[msgid] ?? msgid).replaceAll(/%\((\w+)\)s/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole,
  );
