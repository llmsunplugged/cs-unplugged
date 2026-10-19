// Interface strings. The catalogues are the Django site's gettext files
// (src/locale/<dir>/LC_MESSAGES/django.po, ported by
// scripts/port-translations.ts), so the key is the English msgid, exactly as
// the Django templates' {% trans %} wrote it. A string with no translation
// stays English. scripts/extract-strings.ts collects every msgid the code uses
// into the English catalogue, which is what Crowdin translates.

import { DEFAULT_LOCALE, type Locale, localeDir } from "./content";
import { ALIASES } from "./msgids";
import { type Catalogue, parsePo } from "./po";

const files = import.meta.glob("../locale/*/LC_MESSAGES/django.po", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const catalogues = new Map<string, Catalogue>();

function catalogue(locale: Locale): Catalogue {
  const dir = localeDir(locale);
  if (!catalogues.has(dir)) {
    const text = files[`../locale/${dir}/LC_MESSAGES/django.po`];
    catalogues.set(dir, text === undefined ? new Map() : parsePo(text));
  }
  return catalogues.get(dir)!;
}

/**
 * The locale's translation of an interface string. `values` fill Django's
 * `%(name)s` placeholders, which a translation may reorder.
 */
export function t(
  locale: Locale,
  msgid: string,
  values: Record<string, string | number> = {},
): string {
  const own = locale === DEFAULT_LOCALE ? undefined : catalogue(locale);
  const alias = ALIASES[msgid];
  const text = own?.get(msgid) || (alias && own?.get(alias)) || msgid;
  return text.replaceAll(/%\((\w+)\)s/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole,
  );
}

/** `t` bound to one locale: `const _ = translator(locale)`. */
export const translator =
  (locale: Locale) => (msgid: string, values?: Record<string, string | number>) =>
    t(locale, msgid, values);
