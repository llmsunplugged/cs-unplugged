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

export const hasImage = (path: string) => `../assets/${path}` in files;
