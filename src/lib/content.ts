// The content model: upstream's structure YAML (language-neutral) joined
// with the per-locale text beside it. Everything here is synchronous and
// reads files through Vite, so pages, scripts and tests share one model.

import { z } from "astro/zod";
import { parse } from "yaml";
import { parseJsonString } from "./guards";
import type { TestCase } from "./runner/check";

export const DEFAULT_LOCALE = "en";
/** URL prefixes, as the Django site's. */
export const LOCALES = [DEFAULT_LOCALE, "de", "es", "fr", "mi", "zh-hans"] as const;
export type Locale = (typeof LOCALES)[number];

export const LANGUAGES: Record<Locale, { name: string; lang: string; dir: string }> = {
  en: { name: "English", lang: "en", dir: "en" },
  de: { name: "Deutsch", lang: "de", dir: "de" },
  es: { name: "Español", lang: "es", dir: "es" },
  fr: { name: "Français", lang: "fr", dir: "fr" },
  mi: { name: "Te Reo Māori", lang: "mi", dir: "mi" },
  "zh-hans": { name: "简体中文", lang: "zh-Hans", dir: "zh_Hans" },
};

/** The locale's directory under src/content and src/locale (Crowdin's name). */
export const localeDir = (locale: Locale) => LANGUAGES[locale].dir;

const raw = (glob: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(glob).map(([file, text]) => [file.replace("../content/", ""), text]),
  );

const yamlFiles = raw(
  import.meta.glob<string>("../content/**/*.yaml", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
);
const textFiles = raw(
  import.meta.glob<string>("../content/**/*.txt", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
);
const mdxFiles = raw(
  import.meta.glob<string>("../content/**/*.mdx", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
);

/** A content file's YAML, unchecked; `file` is its path under src/content/. */
function parseYaml(file: string): unknown {
  const text = yamlFiles[file];
  if (text === undefined) throw new Error(`missing content file: ${file}`);
  // upstream repeats a few keys (learning-outcomes.yaml); the last one wins,
  // as it does in the PyYAML loader the Django site used
  return parse(text, { uniqueKeys: false });
}

function validate<T>(file: string, value: unknown, schema: z.ZodType<T>): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new Error(`${file}: ${result.error.message}`);
  return result.data;
}

/** A YAML file (path under src/content/), checked against its schema. */
export const readYaml = <T>(file: string, schema: z.ZodType<T>): T =>
  validate(file, parseYaml(file), schema);

/** A locale's own copy of a YAML file, or the English one where it has none;
 *  undefined when neither exists. */
export function readLocalYaml<T>(locale: Locale, file: string, schema: z.ZodType<T>) {
  const found = [localeDir(locale), DEFAULT_LOCALE]
    .map((dir) => `${dir}/${file}`)
    .find((path) => path in yamlFiles);
  return found && readYaml(found, schema);
}

/** The age groups lessons are written for, by slug. */
export const readAgeGroups = () =>
  readYaml(
    "structure/age-groups.yaml",
    record(z.object({ min_age: z.number(), max_age: z.number() })),
  );

const entriesSchema = z.record(z.string(), z.record(z.string(), z.unknown()));

/** A text YAML file: the locale's entries over the English ones, field by
 *  field, as upstream's loader filled in what a translation lacked. */
function readText<T>(locale: Locale, file: string, schema: z.ZodType<T>): T {
  const englishFile = `${DEFAULT_LOCALE}/${file}`;
  const english = validate(englishFile, parseYaml(englishFile), entriesSchema);
  const ownFile = `${localeDir(locale)}/${file}`;
  const own =
    locale !== DEFAULT_LOCALE && ownFile in yamlFiles
      ? validate(ownFile, parseYaml(ownFile), entriesSchema)
      : {};
  const merged = Object.fromEntries(
    Object.entries(english).map(([key, fields]) => [
      key,
      { ...fields, ...Object.fromEntries(Object.entries(own[key] ?? {}).filter(([, v]) => v)) },
    ]),
  );
  return validate(ownFile, merged, schema);
}

/** Whether the locale has its own text of a file (path without extension). */
export function isTranslated(locale: Locale, file: string): boolean {
  const own = `${localeDir(locale)}/${file}`;
  return `${own}.mdx` in mdxFiles || `${own}.yaml` in yamlFiles;
}

/** `lang` for text read from a file: English where the locale has no copy of
 *  it, so the text is the English fallback, and otherwise unset. */
export const fallbackLang = (locale: Locale, file: string) =>
  locale === DEFAULT_LOCALE || isTranslated(locale, file)
    ? undefined
    : LANGUAGES[DEFAULT_LOCALE].lang;

/** Locale text falls back to English, where upstream showed nothing. */
function localised(locale: Locale, file: string): string {
  const own = `${localeDir(locale)}/${file}`;
  return own in mdxFiles ? own : `${DEFAULT_LOCALE}/${file}`;
}

/** Collection id of a locale's MDX file, or undefined when no locale has it. */
export function docId(locale: Locale, file: string): string | undefined {
  const id = localised(locale, `${file}.mdx`);
  return id in mdxFiles ? id.replace(/\.mdx$/, "") : undefined;
}

/** The title an MDX file carries in its frontmatter. */
export function titleOf(locale: Locale, file: string): string {
  const id = docId(locale, file);
  const title = id && /^---\ntitle: (".*")\n/.exec(mdxFiles[`${id}.mdx`])?.[1];
  if (!title) throw new Error(`no title for ${file}`);
  return parseJsonString(title);
}

const slugs = z.array(z.string()).default([]);
const record = <T extends z.ZodType>(value: T) => z.record(z.string(), value);

const topicSchema = z.object({
  icon: z.string(),
  "age-groups": record(record(z.object({ number: z.number() }))),
});

const lessonSchema = z.object({
  duration: z.number().optional(),
  "computational-thinking-links": z.string().optional(),
  "programming-challenges": slugs,
  "learning-outcomes": slugs,
  "generated-resources": slugs,
  "classroom-resources": slugs,
});

const challengeSchema = z.object({
  "challenge-set-number": z.number(),
  "challenge-number": z.number(),
  "difficulty-level": z.number(),
  "programming-languages": slugs,
  "learning-outcomes": slugs,
  "extra-challenge": z.string().optional(),
  "test-cases": z.record(z.coerce.number(), z.enum(["input", "function"])).default({}),
});

const integrationSchema = z.object({
  number: z.number(),
  "curriculum-areas": slugs,
  "prerequisite-lessons": slugs,
});

export interface Outcome {
  text: string;
  areas: CurriculumArea[];
}

export interface CurriculumArea {
  slug: string;
  name: string;
  colour: string;
}

export interface AgeGroup {
  slug: string;
  min: number;
  max: number;
  /** The lesson's position in this age group's sequence. */
  number: number;
}

export interface Lesson {
  topic: string;
  slug: string;
  title: string;
  duration?: number;
  ages: AgeGroup[];
  outcomes: Outcome[];
  printables: { slug: string; description?: string }[];
  classroomResources: string[];
  challenges: Challenge[];
  /** Path of the computational-thinking links text, without its extension. */
  ctLinks?: string;
}

export interface Language {
  slug: string;
  name: string;
  number: number;
}

export interface Challenge {
  topic: string;
  slug: string;
  title: string;
  set: number;
  number: number;
  difficulty: { level: number; name: string };
  languages: Language[];
  outcomes: Outcome[];
  hasExtraChallenge: boolean;
  testCases: TestCase[];
}

export interface Integration {
  topic: string;
  slug: string;
  title: string;
  number: number;
  areas: CurriculumArea[];
  prerequisites: string[];
}

export interface Topic {
  slug: string;
  title: string;
  lessons: Lesson[];
  challenges: Challenge[];
  integrations: Integration[];
}

function curriculumAreas(locale: Locale): Map<string, CurriculumArea> {
  const structure = readYaml(
    "structure/curriculum-areas.yaml",
    record(z.object({ colour: z.string().optional(), children: slugs })),
  );
  const names = readText(locale, "curriculum-areas.yaml", record(z.object({ name: z.string() })));
  const areas = new Map<string, CurriculumArea>();
  for (const [slug, { colour, children }] of Object.entries(structure)) {
    // child areas take their parent's colour
    for (const area of [slug, ...children]) {
      areas.set(area, { slug: area, name: names[area]?.name ?? area, colour: colour ?? "grey" });
    }
  }
  return areas;
}

function outcomeLookup(locale: Locale): (slug: string) => Outcome {
  const areas = curriculumAreas(locale);
  const structure = readYaml(
    "structure/learning-outcomes.yaml",
    record(z.object({ "curriculum-areas": slugs })),
  );
  const text = readText(locale, "learning-outcomes.yaml", record(z.object({ text: z.string() })));
  return (slug) => {
    if (!text[slug]) throw new Error(`unknown learning outcome: ${slug}`);
    return {
      text: text[slug].text,
      areas: (structure[slug]?.["curriculum-areas"] ?? []).flatMap((area) => areas.get(area) ?? []),
    };
  };
}

function testCases(dir: string, declared: Record<number, "input" | "function">): TestCase[] {
  return Object.entries(declared).map(([id, type]) => {
    const read = (kind: string) => {
      const text = textFiles[`${DEFAULT_LOCALE}/${dir}/test-cases/test-case-${id}-${kind}.txt`];
      if (text === undefined) throw new Error(`${dir}: test case ${id} has no ${kind} file`);
      return text;
    };
    return { id: Number(id), type, given: read(type), expected: read("output") };
  });
}

function loadTopic(locale: Locale, slug: string): Topic {
  const outcome = outcomeLookup(locale);
  const areas = curriculumAreas(locale);
  const structure = readYaml(`structure/${slug}/${slug}.yaml`, topicSchema);
  const ageGroups = readAgeGroups();
  const classroomResources = readText(
    locale,
    "classroom-resources.yaml",
    record(z.object({ description: z.string() })),
  );
  const { languages } = readYaml(
    "structure/programming-challenges-structure.yaml",
    z.object({ languages: record(z.object({ number: z.number() })) }),
  );
  const languageNames = readText(
    locale,
    "programming-challenges-structure-languages.yaml",
    record(z.object({ name: z.string() })),
  );
  const difficulties = readText(
    locale,
    "programming-challenges-structure-difficulties.yaml",
    record(z.object({ name: z.string() })),
  );

  const challengeFile = `structure/${slug}/programming-challenges/programming-challenges.yaml`;
  const challenges: Challenge[] =
    challengeFile in yamlFiles
      ? Object.entries(readYaml(challengeFile, record(challengeSchema)))
          .map(([challenge, data]) => {
            const dir = `${slug}/programming-challenges/${challenge}`;
            return {
              topic: slug,
              slug: challenge,
              title: titleOf(locale, `${dir}/${challenge}`),
              set: data["challenge-set-number"],
              number: data["challenge-number"],
              difficulty: {
                level: data["difficulty-level"],
                name: difficulties[`difficulty-${data["difficulty-level"]}`].name,
              },
              languages: data["programming-languages"]
                .map((language) => ({
                  slug: language,
                  name: languageNames[language].name,
                  number: languages[language].number,
                }))
                .toSorted((a, b) => a.number - b.number),
              outcomes: data["learning-outcomes"].map(outcome),
              hasExtraChallenge: data["extra-challenge"] !== undefined,
              testCases: testCases(dir, data["test-cases"]),
            };
          })
          .toSorted((a, b) => a.set - b.set || a.number - b.number)
      : [];

  const lessons: Lesson[] = Object.entries(
    readYaml(`structure/${slug}/lessons/lessons.yaml`, record(lessonSchema)),
  ).map(([lesson, data]) => {
    const descriptionsFile = `${slug}/lessons/${lesson}-resource-descriptions.yaml`;
    const descriptions =
      `${DEFAULT_LOCALE}/${descriptionsFile}` in yamlFiles
        ? readText(locale, descriptionsFile, record(z.object({ description: z.string() })))
        : {};
    return {
      topic: slug,
      slug: lesson,
      title: titleOf(locale, `${slug}/lessons/${lesson}`),
      duration: data.duration,
      ages: Object.entries(structure["age-groups"]).flatMap(([group, groupLessons]) =>
        groupLessons[lesson]
          ? {
              slug: group,
              min: ageGroups[group].min_age,
              max: ageGroups[group].max_age,
              number: groupLessons[lesson].number,
            }
          : [],
      ),
      outcomes: data["learning-outcomes"].map(outcome),
      printables: data["generated-resources"].map((resource) => ({
        slug: resource,
        description: descriptions[resource]?.description,
      })),
      classroomResources: data["classroom-resources"].map(
        (resource) => classroomResources[resource].description,
      ),
      challenges: challenges.filter((challenge) =>
        data["programming-challenges"].includes(challenge.slug),
      ),
      ctLinks: data["computational-thinking-links"]?.replace(/\.md$/, ""),
    };
  });

  const integrationFile = `structure/${slug}/curriculum-integrations/curriculum-integrations.yaml`;
  const integrations: Integration[] =
    integrationFile in yamlFiles
      ? Object.entries(readYaml(integrationFile, record(integrationSchema)))
          .map(([integration, data]) => ({
            topic: slug,
            slug: integration,
            title: titleOf(locale, `${slug}/curriculum-integrations/${integration}`),
            number: data.number,
            areas: data["curriculum-areas"].flatMap((area) => areas.get(area) ?? []),
            prerequisites: data["prerequisite-lessons"],
          }))
          .toSorted((a, b) => a.number - b.number)
      : [];

  return {
    slug,
    title: titleOf(locale, `${slug}/${slug}`),
    lessons,
    challenges,
    integrations,
  };
}

const cache = new Map<Locale, Topic[]>();

export function getTopics(locale: Locale): Topic[] {
  if (!cache.has(locale)) {
    const { topics } = readYaml(
      "structure/structure.yaml",
      z.object({ topics: z.array(z.string()) }),
    );
    cache.set(
      locale,
      topics.map((slug) => loadTopic(locale, slug)),
    );
  }
  return cache.get(locale)!;
}

export interface GlossaryTerm {
  slug: string;
  term: string;
}

export function getGlossary(locale: Locale): GlossaryTerm[] {
  return Object.keys(mdxFiles)
    .flatMap((file) => /^en\/glossary\/(.+)\.mdx$/.exec(file)?.[1] ?? [])
    .map((slug) => ({ slug, term: titleOf(locale, `glossary/${slug}`) }))
    .toSorted((a, b) => a.term.localeCompare(b.term));
}

/** The lessons a challenge belongs to; upstream links each to at most one. */
export function lessonsOf(topic: Topic, challenge: Challenge): Lesson[] {
  return topic.lessons.filter((lesson) => lesson.challenges.some((c) => c.slug === challenge.slug));
}

/** The Python a solution file holds: the body of its first code fence. */
export function solutionCode(
  locale: Locale,
  challenge: Challenge,
  language: string,
): string | undefined {
  const id = docId(
    locale,
    `${challenge.topic}/programming-challenges/${challenge.slug}/${language}-solution`,
  );
  return id && /```python\n([\s\S]*?)\n```/.exec(mdxFiles[`${id}.mdx`])?.[1];
}
