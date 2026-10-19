// getStaticPaths helpers: every route is generated once per locale.

import {
  type Challenge,
  getTopics,
  type Lesson,
  type Locale,
  LOCALES,
  type Topic,
} from "./content";
import { t } from "./i18n";

export const localePaths = () => LOCALES.map((locale) => ({ params: { locale } }));

export const topicPaths = () =>
  LOCALES.flatMap((locale) =>
    getTopics(locale).map((topic) => ({ params: { locale, topic: topic.slug }, props: { topic } })),
  );

export const lessonPaths = () =>
  topicPaths().flatMap(({ params, props: { topic } }) =>
    topic.lessons.map((lesson) => ({
      params: { ...params, lesson: lesson.slug },
      props: { topic, lesson },
    })),
  );

export const topicCrumbs = (locale: Locale, topic: Topic) => [
  { text: t(locale, "Topics"), href: `/${locale}/topics/` },
  { text: topic.title, href: `/${locale}/topics/${topic.slug}/` },
];

export const lessonCrumbs = (locale: Locale, topic: Topic, lesson: Lesson) => [
  ...topicCrumbs(locale, topic),
  { text: lesson.title, href: `/${locale}/topics/${topic.slug}/${lesson.slug}/` },
];

// The languages the code editor runs: typed Python, and blocks that generate
// Python. Scratch challenges are built on the Scratch website instead.
export const EDITOR_LANGUAGES = ["python", "block-based"] as const;
export type EditorLanguage = (typeof EDITOR_LANGUAGES)[number];

/** The editor languages a challenge is written for. */
export const editorLanguages = (challenge: Challenge) =>
  EDITOR_LANGUAGES.filter((slug) => challenge.languages.some((language) => language.slug === slug));

/** The challenges of a lesson that can be attempted in the code editor. */
export const editorChallenges = (lesson: Lesson, language?: EditorLanguage) =>
  lesson.challenges.filter((challenge) =>
    language
      ? editorLanguages(challenge).includes(language)
      : editorLanguages(challenge).length > 0,
  );

export const editorPaths = () =>
  lessonPaths().flatMap(({ params, props: { topic, lesson } }) =>
    editorChallenges(lesson).flatMap((challenge) =>
      editorLanguages(challenge).map((language) => ({
        params: { ...params, challenge: challenge.slug, language },
        props: { topic, lesson, challenge },
      })),
    ),
  );
