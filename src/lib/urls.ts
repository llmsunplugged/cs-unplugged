// Route builders. Paths match the Django site's, so no page moves.

import type { Challenge, Integration, Lesson, Locale } from "./content";

/** A locale-prefixed path with the trailing slash every route carries. */
export function url(locale: Locale, ...segments: string[]): string {
  return `/${[locale, ...segments].join("/")}/`;
}

export const topicUrl = (locale: Locale, topic: string) => url(locale, "topics", topic);
export const lessonUrl = (locale: Locale, lesson: Lesson) =>
  url(locale, "topics", lesson.topic, lesson.slug);
export const lessonChallengesUrl = (locale: Locale, lesson: Lesson) =>
  url(locale, "topics", lesson.topic, lesson.slug, "programming");
export const challengeUrl = (locale: Locale, challenge: Challenge) =>
  url(locale, "topics", challenge.topic, "programming", challenge.slug);
export const solutionUrl = (locale: Locale, challenge: Challenge, language: string) =>
  url(locale, "topics", challenge.topic, "programming", challenge.slug, `${language}-solution`);
export const integrationUrl = (locale: Locale, integration: Integration) =>
  url(locale, "topics", integration.topic, "integrations", integration.slug);
export const glossaryUrl = (locale: Locale, term?: string) =>
  url(locale, "topics", "glossary") + (term ? `#${term}` : "");
export const resourceUrl = (locale: Locale, resource: string) => url(locale, "resources", resource);
export const editorLessonUrl = (locale: Locale, lesson: Lesson) =>
  url(locale, "plugging-it-in", lesson.topic, lesson.slug);
export const editorUrl = (locale: Locale, lesson: Lesson, challenge: Challenge, language: string) =>
  url(locale, "plugging-it-in", lesson.topic, lesson.slug, challenge.slug, language);
