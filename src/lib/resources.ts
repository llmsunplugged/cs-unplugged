// Printable resources. The PDFs are generated offline by
// scripts/printables/generate.py and served from a bucket; that script also
// writes src/data/resources.json, the metadata these pages are built from.

import { z } from "astro/zod";
import data from "../data/resources.json";
import { type Locale, titleOf } from "./content";

const resourceSchema = z.object({
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  options: z.array(
    z.object({
      name: z.string(),
      label: z.string(),
      default: z.string(),
      values: z.array(z.object({ value: z.string(), label: z.string() })),
    }),
  ),
  files: z.array(
    z.object({
      options: z.record(z.string(), z.string()),
      filename: z.string(),
      bytes: z.number(),
    }),
  ),
});

export type Resource = z.infer<typeof resourceSchema>;

export const resources: Resource[] = z.array(resourceSchema).parse(data);

export const findResource = (slug: string) => resources.find((resource) => resource.slug === slug);

/** The text of a printable (its name is the title), beside the other content. */
export const resourceText = (slug: string) => `resources/${slug}`;

/** A printable's name in a locale; resources.json holds only the English. */
export const resourceName = (locale: Locale, slug: string) => titleOf(locale, resourceText(slug));

// Where the PDFs are served from. A build must be told (the bucket's public
// URL, or the local preview server via `pnpm run build:local`); the dev
// server falls back to the path scripts/prepare-public.ts copies them to.
const base =
  import.meta.env.PUBLIC_RESOURCE_BASE_URL ??
  (import.meta.env.DEV ? "/static/resources" : undefined);
if (!base) {
  throw new Error(
    "PUBLIC_RESOURCE_BASE_URL is not set: give the bucket URL, or run `pnpm run build:local`",
  );
}
export const RESOURCE_BASE = base.replace(/\/$/, "");

// The PDFs are English only, whatever the page's locale.
export const fileUrl = (resource: Resource, filename: string) =>
  `${RESOURCE_BASE}/en/${resource.slug}/${encodeURIComponent(filename)}`;
