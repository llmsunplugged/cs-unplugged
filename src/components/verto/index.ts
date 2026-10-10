// The components the ported MDX uses in place of verto tags
// (scripts/verto.ts does the conversion).

import Embed from "./Embed.astro";
import Figure from "./Figure.astro";
import GlossaryLink from "./GlossaryLink.astro";
import InlineImage from "./InlineImage.astro";
import Panel from "./Panel.astro";
import Video from "./Video.astro";

export const components = { Embed, Figure, GlossaryLink, InlineImage, Panel, Video };
