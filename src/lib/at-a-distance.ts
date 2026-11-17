// The "CS Unplugged at a distance" lessons: upstream's structure YAML joined
// with each locale's text, as src/lib/content.ts does for the topics.
// scripts/port-at-a-distance.ts writes the files this reads.

import { z } from "astro/zod";
import { parse } from "yaml";
import { DEFAULT_LOCALE, type Locale, localeDir, LOCALES, titleOf } from "./content";
import { t } from "./i18n";
import { image } from "./images";
import { msg } from "./msgids";
import { RESOURCE_BASE } from "./resources";
import { url } from "./urls";

const SECTION = "at-a-distance";

const raw = (glob: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(glob).map(([file, text]) => [file.replace("../content/", ""), text]),
  );

const yamlFiles = raw(
  import.meta.glob<string>("../content/*/at-a-distance/**/*.yaml", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
);
// the slide decks, and the script a deck's template carried
const htmlFiles = raw(
  import.meta.glob<string>("../content/*/at-a-distance/**/*.html", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
);
// files a deck inlines rather than links to
const svgFiles = import.meta.glob<string>("../assets/img/at_a_distance/**/*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});

function readYaml<T>(file: string, schema: z.ZodType<T>): T {
  const text = yamlFiles[file];
  if (text === undefined) throw new Error(`missing content file: ${file}`);
  const result = schema.safeParse(parse(text));
  if (!result.success) throw new Error(`${file}: ${result.error.message}`);
  return result.data;
}

/** A locale's own file, or the English one when it has no translation. */
function localised(
  files: Record<string, string>,
  locale: Locale,
  file: string,
): string | undefined {
  return (
    files[`${localeDir(locale)}/${SECTION}/${file}`] ??
    files[`${DEFAULT_LOCALE}/${SECTION}/${file}`]
  );
}

// the Django model's choices, and the labels it gives them
const SUITABILITY = {
  suitable: msg("Suitable"),
  "not-suitable": msg("Not suitable"),
  "not-recommended": msg("Not recommended"),
} as const;
const suitability = z.enum(["suitable", "not-suitable", "not-recommended"]);

export type Suitability = z.infer<typeof suitability>;
export const suitabilityLabel = (locale: Locale, value: Suitability) =>
  t(locale, SUITABILITY[value]);

const lessonSchema = z.object({
  icon: z.string().optional(),
  "suitable-for-teaching-students": suitability,
  "suitable-for-teaching-educators": suitability,
  "supporting-resources": z.boolean().default(false),
});

const supportingResourcesSchema = z.array(z.object({ text: z.string(), url: z.url() }));

export interface SupportingResource {
  text: string;
  url: string;
}

export interface DistanceLesson {
  slug: string;
  title: string;
  icon?: string;
  students: Suitability;
  educators: Suitability;
  supportingResources: SupportingResource[];
  /** Path of the introduction text, without its extension. */
  introduction: string;
}

function loadLesson(locale: Locale, slug: string): DistanceLesson {
  const structure = readYaml(`structure/${SECTION}/${slug}/${slug}.yaml`, lessonSchema);
  const resourcesFile = [localeDir(locale), DEFAULT_LOCALE]
    .map((l) => `${l}/${SECTION}/${slug}/supporting-resources.yaml`)
    .find((file) => file in yamlFiles);
  if (structure["supporting-resources"] && !resourcesFile) {
    throw new Error(`${slug}: declares supporting resources but has no supporting-resources.yaml`);
  }
  const introduction = `${SECTION}/${slug}/introduction`;
  return {
    slug,
    title: titleOf(locale, introduction),
    icon: structure.icon,
    students: structure["suitable-for-teaching-students"],
    educators: structure["suitable-for-teaching-educators"],
    supportingResources:
      structure["supporting-resources"] && resourcesFile
        ? readYaml(resourcesFile, supportingResourcesSchema)
        : [],
    introduction,
  };
}

const cache = new Map<Locale, DistanceLesson[]>();

/** The lessons, in the order the structure file lists them. */
export function getDistanceLessons(locale: Locale): DistanceLesson[] {
  if (!cache.has(locale)) {
    const { lessons } = readYaml(
      `structure/${SECTION}/structure.yaml`,
      z.object({ lessons: z.array(z.string()) }),
    );
    cache.set(
      locale,
      lessons.map((slug) => loadLesson(locale, slug)),
    );
  }
  return cache.get(locale)!;
}

/**
 * A lesson's slides, ready for the deck page: the HTML fragment
 * scripts/django-slides.ts wrote, with each static path swapped for the built
 * asset's URL and each static-file marker for the file itself.
 */
export function slidesOf(locale: Locale, lesson: DistanceLesson): string {
  const html = localised(htmlFiles, locale, `${lesson.slug}/slides.html`);
  if (html === undefined) throw new Error(`${lesson.slug}: no slides.html`);
  return html
    .replaceAll(
      /\b(src|data-background-image)="(img\/[^"]+)"/g,
      (_, attribute: string, file: string) => `${attribute}="${image(file).src}"`,
    )
    .replaceAll(/<!-- static-file: (\S+) -->/g, (_, file: string) => {
      const svg = svgFiles[`../assets/${file}`];
      if (svg === undefined) throw new Error(`${lesson.slug}: no static file at ${file}`);
      return svg;
    });
}

/** The <script> a deck's template carried, if it had one. */
export const slidesScriptOf = (lesson: DistanceLesson) =>
  htmlFiles[`structure/${SECTION}/${lesson.slug}/slides-script.html`];

// --- routes ----------------------------------------------------------------
// The path helpers live here rather than in paths.ts and urls.ts so the
// section is one module; getStaticPaths cannot see a page's own constants.

export const distanceUrl = (locale: Locale, ...segments: string[]) =>
  url(locale, SECTION, ...segments);
export const distanceLessonUrl = (locale: Locale, lesson: DistanceLesson) =>
  distanceUrl(locale, lesson.slug);
export const distanceSlidesUrl = (locale: Locale, lesson: DistanceLesson) =>
  distanceUrl(locale, lesson.slug, "slides");

export const distanceLessonPaths = () =>
  LOCALES.flatMap((locale) =>
    getDistanceLessons(locale).map((lesson) => ({
      params: { locale, lesson: lesson.slug },
      props: { lesson },
    })),
  );

export const distanceCrumbs = (locale: Locale) => [
  { text: t(locale, "CS Unplugged at a distance"), href: distanceUrl(locale) },
];

// --- downloads -------------------------------------------------------------
// The slides and speaker-notes PDFs are generated offline by
// scripts/at-a-distance-pdfs.ts and served from the bucket the printables
// are in, under slides/ with the path the Django site gave them beneath
// /static/. They are English only, whatever the page's locale.

export type SlidesFile = "slides" | "speaker-notes";

export const slidesFilename = (lesson: string, file: SlidesFile) => `${lesson}-${file}.pdf`;

export const slidesFileUrl = (lesson: DistanceLesson, file: SlidesFile) =>
  `${RESOURCE_BASE}/slides/${DEFAULT_LOCALE}/${lesson.slug}/${slidesFilename(lesson.slug, file)}`;
