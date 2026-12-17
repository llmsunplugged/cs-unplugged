import { defineSiteConfig } from "astro-theme-university/types";
import logoDark from "./assets/brand/cs-unplugged-logo-white.svg";
import logo from "./assets/brand/cs-unplugged-logo.svg";
import favicon from "./assets/brand/logo-mono-small.svg";
import { LANGUAGES, type Locale } from "./lib/content";
import { translator } from "./lib/i18n";
import { url } from "./lib/urls";

export const siteConfig = (locale: Locale) => {
  const _ = translator(locale);
  return defineSiteConfig({
    name: "CS Unplugged",
    lang: LANGUAGES[locale].lang,
    homeHref: url(locale),
    labels: {
      search: _("Search"),
      searchResults: _("Search results"),
      skipToContent: _("Skip to main content"),
      menu: _("Menu"),
      switchToDark: _("Switch to dark theme"),
      switchToLight: _("Switch to light theme"),
    },
    logo,
    logoDark,
    favicon,
    links: [
      { text: _("Topics"), href: url(locale, "topics") },
      { text: _("Printables"), href: url(locale, "resources") },
      { text: _("Plugging it in"), href: url(locale, "plugging-it-in") },
      { text: _("At home"), href: url(locale, "at-home") },
      { text: _("At a distance"), href: url(locale, "at-a-distance") },
      { text: _("About"), href: url(locale, "about") },
    ],
    legalLinks: [
      { text: _("Contact us"), href: url(locale, "contact") },
      { text: _("People"), href: url(locale, "people") },
      { text: _("Principles"), href: url(locale, "principles") },
      { text: _("Online courses"), href: url(locale, "moocs") },
      { text: _("Third-party licences"), href: "/third-party-licences.txt" },
    ],
    licence: "CC-BY-SA-4.0",
    meta: [
      _(
        'CS Unplugged is a project by the <a href="https://www.canterbury.ac.nz/">University of Canterbury</a> Computer Science Education Research Group.',
      ),
      _(
        'This is an experimental port of <a href="https://github.com/uccser/cs-unplugged">their website</a>, with changes. The live site is <a href="https://www.csunplugged.org/">www.csunplugged.org</a>.',
      ),
    ],
  });
};
