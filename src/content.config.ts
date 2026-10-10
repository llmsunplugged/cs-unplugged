import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

// Every piece of translatable text, keyed by its path under src/content
// ("en/binary-numbers/lessons/how-binary-digits-work"). The structure that
// joins the pieces into topics and lessons is src/lib/content.ts.
const docs = defineCollection({
  loader: glob({
    pattern: "**/*.mdx",
    base: "./src/content",
    generateId: ({ entry }) => entry.replace(/\.mdx$/, ""),
  }),
  schema: z.object({ title: z.string().optional() }),
});

export const collections = { docs };
