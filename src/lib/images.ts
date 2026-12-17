// Content images, looked up by the `img/...` path the Markdown uses.

import type { ImageMetadata } from "astro";

const files = import.meta.glob<{ default: ImageMetadata }>(
  "../assets/img/**/*.{png,jpg,jpeg,gif,svg}",
  {
    eager: true,
  },
);

export function image(path: string): ImageMetadata {
  const found = files[`../assets/${path}`];
  if (!found) throw new Error(`no image at src/assets/${path}`);
  return found.default;
}

/** The `srcset` widths and `sizes` of a content image shown at most `maxWidth`
 *  CSS pixels wide, up to double density. */
export function sizing({ width, format }: ImageMetadata, maxWidth: number) {
  if (format === "svg") return {};
  const widths = [maxWidth / 2, maxWidth, maxWidth * 1.5, maxWidth * 2].filter((w) => w < width);
  return {
    widths: [...widths, Math.min(width, maxWidth * 2)],
    sizes: `(width >= ${maxWidth + 48}px) ${maxWidth}px, 100vw`,
  };
}
