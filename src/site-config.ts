import { defineSiteConfig } from "astro-theme-university/types";
import logoDark from "./assets/brand/cs-unplugged-logo-white.svg";
import logo from "./assets/brand/cs-unplugged-logo.svg";
import favicon from "./assets/brand/logo-mono-small.svg";
import type { Locale } from "./lib/content";
import { url } from "./lib/urls";

export const siteConfig = (locale: Locale) =>
  defineSiteConfig({
    name: "CS Unplugged",
    logo,
    logoDark,
    favicon,
    links: [
      { text: "Topics", href: url(locale, "topics") },
      { text: "Printables", href: url(locale, "resources") },
      { text: "Plugging it in", href: url(locale, "plugging-it-in") },
      { text: "At home", href: url(locale, "at-home") },
      { text: "At a distance", href: url(locale, "at-a-distance") },
      { text: "About", href: url(locale, "about") },
      { text: "Search", href: url(locale, "search") },
    ],
    legalLinks: [
      { text: "Contact us", href: url(locale, "contact") },
      { text: "People", href: url(locale, "people") },
      { text: "Principles", href: url(locale, "principles") },
      { text: "Online courses", href: url(locale, "moocs") },
    ],
    licence: "CC-BY-SA-4.0",
    meta: [
      'CS Unplugged is a project by the <a href="https://www.canterbury.ac.nz/">University of Canterbury</a> Computer Science Education Research Group.',
    ],
  });
