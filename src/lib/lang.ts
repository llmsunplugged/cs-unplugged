// Language of parts (WCAG 3.1.2): English text shown on another language's
// page carries `lang="en"`. The text is a run of sibling elements placed one
// by one on the theme's grid, so each gets the attribute rather than a
// wrapper, which would take them off the grid.

import { fromHtml } from "hast-util-from-html";
import { toHtml } from "hast-util-to-html";

/** The HTML with `lang` set on each of its top-level elements. */
export function withLang(html: string, lang: string): string {
  const tree = fromHtml(html, { fragment: true });
  for (const node of tree.children) {
    if (node.type === "element") node.properties.lang = lang;
  }
  return toHtml(tree, { allowDangerousHtml: true });
}
