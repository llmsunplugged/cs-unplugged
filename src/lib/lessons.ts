// One description for every lesson on the site, whichever section it lives
// in. The three sections keep their own loaders and their own content; this
// joins what they know into the shape the lesson pages display
// (src/components/LessonMeta.astro) and the search page filters on.

import { z } from "astro/zod";
import { parse } from "yaml";
import {
  type DistanceLesson,
  distanceLessonUrl,
  getDistanceLessons,
  type Suitability,
  suitabilityLabel,
} from "./at-a-distance";
import { type Activity, activityUrl, getActivities } from "./at-home";
import { type CurriculumArea, getTopics, type Lesson, type Locale } from "./content";
import { t } from "./i18n";
import { msg } from "./msgids";
import { lessonUrl, topicUrl } from "./urls";

export const FORMATS = {
  classroom: msg("In the classroom"),
  "at-home": msg("At home"),
  "at-a-distance": msg("At a distance"),
} as const;
export type Format = keyof typeof FORMATS;

export const formatLabel = (locale: Locale, format: Format) => t(locale, FORMATS[format]);

export interface Audience {
  /** "Teaching students" or "Teaching educators", in the page's language. */
  name: string;
  verdict: Suitability;
  /** The verdict in words: "Suitable", "Not recommended". */
  label: string;
}

export interface LessonSummary {
  format: Format;
  slug: string;
  title: string;
  href: string;
  /** The topics the lesson belongs with; a classroom lesson has exactly one. */
  topics: { slug: string; title: string; href: string }[];
  /** Minutes. */
  duration: number;
  /** At least one age group. */
  ages: { min: number; max: number }[];
  curriculumAreas: CurriculumArea[];
  /** Whether an at-a-distance lesson suits each audience it might be taught to. */
  audiences: Audience[];
  /** Fields a person filled in by judgement, not yet checked by the content team. */
  inferred: string[];
}

const files = import.meta.glob<string>(
  ["../content/structure/lesson-metadata.yaml", "../content/structure/age-groups.yaml"],
  { eager: true, query: "?raw", import: "default" },
);

function read<T>(file: string, schema: z.ZodType<T>): T {
  const result = schema.safeParse(parse(files[`../content/structure/${file}`]));
  if (!result.success) throw new Error(`${file}: ${result.error.message}`);
  return result.data;
}

const extraSchema = z.record(
  z.string(),
  z.strictObject({
    topics: z.array(z.string()),
    ages: z.array(z.string()).min(1),
    duration: z.number().int().positive(),
    inferred: z.array(z.enum(["topics", "ages", "duration"])).default([]),
  }),
);

function summarise(locale: Locale): LessonSummary[] {
  const topics = getTopics(locale);
  const extra = read(
    "lesson-metadata.yaml",
    z.strictObject({ "at-home": extraSchema, "at-a-distance": extraSchema }),
  );
  const ageGroups = read(
    "age-groups.yaml",
    z.record(z.string(), z.object({ min_age: z.number(), max_age: z.number() })),
  );

  const topic = (slug: string, lesson: string) => {
    const found = topics.find((candidate) => candidate.slug === slug);
    if (!found) throw new Error(`lesson-metadata.yaml: ${lesson} names unknown topic ${slug}`);
    return { slug, title: found.title, href: topicUrl(locale, slug) };
  };
  const ages = (group: string, lesson: string) => {
    const found = ageGroups[group];
    if (!found) throw new Error(`lesson-metadata.yaml: ${lesson} names unknown age group ${group}`);
    return { min: found.min_age, max: found.max_age };
  };
  // every lesson of a section must be described, and nothing else
  const described = (section: keyof typeof extra, slugs: string[]) => {
    const missing = slugs.filter((slug) => !(slug in extra[section]));
    const unknown = Object.keys(extra[section]).filter((slug) => !slugs.includes(slug));
    if (missing.length + unknown.length > 0) {
      throw new Error(
        `lesson-metadata.yaml: ${section} is missing [${missing.join(",")}] and has unknown [${unknown.join(",")}]`,
      );
    }
    return (slug: string) => {
      const entry = extra[section][slug];
      return {
        topics: entry.topics.map((name) => topic(name, slug)),
        ages: entry.ages.map((group) => ages(group, slug)),
        duration: entry.duration,
        inferred: entry.inferred,
      };
    };
  };

  const classroom = (lesson: Lesson): LessonSummary => {
    // the upstream YAML leaves both optional; this site does not
    if (lesson.duration === undefined || lesson.ages.length === 0) {
      throw new Error(`${lesson.topic}/${lesson.slug}: a lesson needs a duration and an age group`);
    }
    return classroomSummary(lesson, lesson.duration);
  };
  const classroomSummary = (lesson: Lesson, duration: number): LessonSummary => ({
    format: "classroom",
    slug: lesson.slug,
    title: lesson.title,
    href: lessonUrl(locale, lesson),
    topics: [topic(lesson.topic, lesson.slug)],
    duration,
    ages: lesson.ages.map(({ min, max }) => ({ min, max })),
    curriculumAreas: lesson.outcomes
      .flatMap((outcome) => outcome.areas)
      .filter((area, i, all) => all.findIndex((a) => a.slug === area.slug) === i),
    audiences: [],
    inferred: [],
  });

  const activities = getActivities(locale);
  const homeExtra = described(
    "at-home",
    activities.map((a) => a.slug),
  );
  const atHome = (activity: Activity): LessonSummary => ({
    format: "at-home",
    slug: activity.slug,
    title: activity.title,
    href: activityUrl(locale, activity.slug),
    curriculumAreas: [],
    audiences: [],
    ...homeExtra(activity.slug),
  });

  const distanceLessons = getDistanceLessons(locale);
  const distanceExtra = described(
    "at-a-distance",
    distanceLessons.map((l) => l.slug),
  );
  const atADistance = (lesson: DistanceLesson): LessonSummary => ({
    format: "at-a-distance",
    slug: lesson.slug,
    title: lesson.title,
    href: distanceLessonUrl(locale, lesson),
    curriculumAreas: [],
    audiences: [
      audience(locale, msg("Teaching students"), lesson.students),
      audience(locale, msg("Teaching educators"), lesson.educators),
    ],
    ...distanceExtra(lesson.slug),
  });

  return [
    ...topics.flatMap((entry) => entry.lessons.map(classroom)),
    ...activities.map(atHome),
    ...distanceLessons.map(atADistance),
  ];
}

const audience = (locale: Locale, name: string, verdict: Suitability): Audience => ({
  name: t(locale, name),
  verdict,
  label: suitabilityLabel(locale, verdict),
});

const cache = new Map<Locale, LessonSummary[]>();

/** Every lesson on the site: classroom lessons, then at home, then at a distance. */
export function getLessons(locale: Locale): LessonSummary[] {
  if (!cache.has(locale)) cache.set(locale, summarise(locale));
  return cache.get(locale)!;
}

export function findLesson(locale: Locale, format: Format, slug: string, topic?: string) {
  const lesson = getLessons(locale).find(
    (l) => l.format === format && l.slug === slug && (!topic || l.topics[0]?.slug === topic),
  );
  if (!lesson) throw new Error(`no ${format} lesson ${slug}`);
  return lesson;
}

export const agesLabel = (locale: Locale, { min, max }: { min: number; max: number }) =>
  t(locale, "%(lower)s to %(upper)s", { lower: min, upper: max });
export const durationLabel = (locale: Locale, minutes: number) =>
  t(locale, "%(minutes)s minutes", { minutes });
