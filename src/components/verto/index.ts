// The components the ported MDX uses in place of verto tags
// (scripts/verto.ts does the conversion), and its links.

import Embed from "./Embed.astro";
import Figure from "./Figure.astro";
import GlossaryLink from "./GlossaryLink.astro";
import InlineImage from "./InlineImage.astro";
import Link from "./Link.astro";
import Panel from "./Panel.astro";
import Video from "./Video.astro";

export const components = { a: Link, Embed, Figure, GlossaryLink, InlineImage, Panel, Video };
