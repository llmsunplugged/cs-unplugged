// The general pages: prose at src/content/<locale>/general/<slug>.mdx, routed
// at /<locale>/<slug>/ as on the Django site.

import { type Locale, LOCALES, titleOf } from "./content";
import { url } from "./urls";

/** The pages listed in the "About pages" navigation, in upstream's order. */
export const ABOUT_PAGES = [
  "about",
  "computational-thinking",
  "principles",
  "people",
  "contact",
] as const;

/** The other general pages, which stand alone. */
const STANDALONE_PAGES = ["what-is-computer-science", "how-do-i-teach-cs-unplugged"] as const;

export const generalPaths = () =>
  LOCALES.flatMap((locale) =>
    [...ABOUT_PAGES, ...STANDALONE_PAGES].map((page) => ({ params: { locale, page } })),
  );

export const isAboutPage = (page: string) => (ABOUT_PAGES as readonly string[]).includes(page);

export const generalTitle = (locale: Locale, page: string) => titleOf(locale, `general/${page}`);

export const aboutLinks = (locale: Locale) =>
  ABOUT_PAGES.map((page) => ({ text: generalTitle(locale, page), href: url(locale, page) }));
