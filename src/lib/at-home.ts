// The "CS Unplugged at home" section: upstream's activities.yaml (structure)
// joined with each activity's text and steps, and its Arnold's challenges.

import { z } from "astro/zod";
import { parse } from "yaml";
import { DEFAULT_LOCALE, docId, type Locale, localeDir, LOCALES, titleOf } from "./content";
import { t } from "./i18n";
import { url } from "./urls";

const structureFiles = import.meta.glob<string>("../content/structure/at-home/*.yaml", {
  query: "?raw",
  import: "default",
  eager: true,
});
const textFiles = import.meta.glob<string>("../content/*/at-home/*/*.yaml", {
  query: "?raw",
  import: "default",
  eager: true,
});

const structureSchema = z.object({
  activities: z.record(z.string(), z.object({ "order-number": z.number(), icon: z.string() })),
});

const stepsSchema = z.array(
  z.object({
    image: z.string(),
    image_description: z.string(),
    presenter_says: z.string().optional(),
    presenter_commentary: z.string().optional(),
  }),
);

const challengesSchema = z.record(
  z.coerce.number(),
  z.object({
    question: z.string(),
    // YAML reads an unquoted answer such as 255 as a number
    answer: z.coerce.string().optional(),
    image: z.string().optional(),
    image_description: z.string().optional(),
  }),
);

export interface Step {
  image: string;
  imageDescription: string;
  /** HTML, as upstream wrote it. */
  says?: string;
  /** HTML, as upstream wrote it. */
  commentary?: string;
}

export interface AtHomeChallenge {
  number: number;
  /** "Challenge #1", as the Django site titled it. */
  title: string;
  question: string;
  /** Left out when the challenge has no typed answer. */
  answer?: string;
  image?: string;
  imageDescription: string;
}

export const SECTIONS = [
  "activity-extra-information",
  "inside-the-computer",
  "project",
  "more-information",
] as const;
export type Section = (typeof SECTIONS)[number];

export interface Activity {
  slug: string;
  title: string;
  icon: string;
  steps: Step[];
  challenges: AtHomeChallenge[];
  /** Which of the optional text sections the activity has. */
  sections: Record<Section, boolean>;
}

/** The path of an activity's text file, as `Doc` and `docId` take it. */
export const activityDoc = (activity: string, file: string) => `at-home/${activity}/${file}`;

function readText<T>(locale: Locale, activity: string, file: string, schema: z.ZodType<T>) {
  const found = [localeDir(locale), DEFAULT_LOCALE]
    .map((l) => `../content/${l}/at-home/${activity}/${file}`)
    .find((path) => path in textFiles);
  if (!found) return undefined;
  const result = schema.safeParse(parse(textFiles[found]));
  if (!result.success) throw new Error(`${found}: ${result.error.message}`);
  return result.data;
}

function readStructure() {
  const text = structureFiles["../content/structure/at-home/activities.yaml"];
  if (text === undefined)
    throw new Error("missing content file: structure/at-home/activities.yaml");
  const result = structureSchema.safeParse(parse(text));
  if (!result.success) throw new Error(`at-home activities.yaml: ${result.error.message}`);
  return result.data.activities;
}

export function getActivities(locale: Locale): Activity[] {
  return Object.entries(readStructure())
    .toSorted(([, a], [, b]) => a["order-number"] - b["order-number"])
    .map(([slug, { icon }]) => {
      const steps = readText(locale, slug, "activity-steps.yaml", stepsSchema);
      if (!steps) throw new Error(`${slug}: no activity-steps.yaml`);
      const challenges = readText(locale, slug, "challenges.yaml", challengesSchema) ?? {};
      const hasSection = (section: Section) =>
        docId(locale, activityDoc(slug, section)) !== undefined;
      return {
        slug,
        title: titleOf(locale, activityDoc(slug, "introduction")),
        icon,
        steps: steps.map((step) => ({
          image: step.image,
          imageDescription: step.image_description,
          says: step.presenter_says,
          commentary: step.presenter_commentary,
        })),
        challenges: Object.entries(challenges)
          .toSorted(([a], [b]) => Number(a) - Number(b))
          .map(([number, challenge]) => ({
            number: Number(number),
            title: `${t(locale, "Challenge").trim()} #${number}`,
            question: challenge.question,
            answer: challenge.answer,
            image: challenge.image,
            imageDescription: challenge.image_description ?? "",
          })),
        sections: {
          "activity-extra-information": hasSection("activity-extra-information"),
          "inside-the-computer": hasSection("inside-the-computer"),
          project: hasSection("project"),
          "more-information": hasSection("more-information"),
        } satisfies Record<Section, boolean>,
      };
    });
}

export const atHomeUrl = (locale: Locale) => url(locale, "at-home");
export const activityUrl = (locale: Locale, activity: string) => url(locale, "at-home", activity);
export const activityChallengesUrl = (locale: Locale, activity: string) =>
  url(locale, "at-home", activity, "challenges");

// getStaticPaths helpers: every route is generated once per locale
export const activityPaths = () =>
  LOCALES.flatMap((locale) =>
    getActivities(locale).map((activity) => ({
      params: { locale, activity: activity.slug },
      props: { activity },
    })),
  );

export const challengePaths = () =>
  activityPaths().filter(({ props }) => props.activity.challenges.length > 0);
