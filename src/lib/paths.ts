// getStaticPaths helpers: every route is generated once per locale.

import { getTopics, type Lesson, type Locale, LOCALES, type Topic } from "./content";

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
  { text: "Topics", href: `/${locale}/topics/` },
  { text: topic.title, href: `/${locale}/topics/${topic.slug}/` },
];

export const lessonCrumbs = (locale: Locale, topic: Topic, lesson: Lesson) => [
  ...topicCrumbs(locale, topic),
  { text: lesson.title, href: `/${locale}/topics/${topic.slug}/${lesson.slug}/` },
];

// Python only: the block-based editor (Blockly generating Python) is not
// ported yet.
export const EDITOR_LANGUAGE = "python";

/** The challenges of a lesson that can be attempted in the code editor. */
export const editorChallenges = (lesson: Lesson) =>
  lesson.challenges.filter((challenge) =>
    challenge.languages.some((language) => language.slug === EDITOR_LANGUAGE),
  );

export const editorPaths = () =>
  lessonPaths().flatMap(({ params, props: { topic, lesson } }) =>
    editorChallenges(lesson).map((challenge) => ({
      params: { ...params, challenge: challenge.slug, language: EDITOR_LANGUAGE },
      props: { topic, lesson, challenge },
    })),
  );
