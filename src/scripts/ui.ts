// A browser script's interface strings, in the page's language (see
// src/lib/client-strings.ts). `values` fill `%(name)s` placeholders.

import type { ClientString } from "../lib/client-strings";
import { isStringRecord } from "../lib/guards";

const parsed: unknown = JSON.parse(document.querySelector("#ui-strings")?.textContent ?? "{}");
if (!isStringRecord(parsed)) throw new Error("#ui-strings is not an object of strings");
const strings: Partial<Record<string, string>> = parsed;

export const ui = (msgid: ClientString, values: Record<string, string | number> = {}) =>
  (strings[msgid] ?? msgid).replaceAll(/%\((\w+)\)s/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole,
  );
