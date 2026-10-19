// The interface strings the browser scripts show. Page.astro writes their
// translations into every page (#ui-strings), and src/scripts/ui.ts reads
// them, so the gettext catalogues never reach the client bundle.

export const CLIENT_STRINGS = [
  // search
  "Type of content",
  "Lesson format",
  "Topic",
  "Ages",
  "Duration",
  "Suitable for",
  "Curriculum area",
  "The search index is not available.",
  "%(count)s result",
  "%(count)s results",
  // code editor
  "Started",
  "Correct",
  "Incorrect",
  "Not started",
  "Running your code…",
  "All tests passed.",
  "Some tests did not pass.",
  "Loading Python…",
  "Python is ready.",
  "Python could not be loaded. Check your connection and reload the page.",
  // at-home challenges
  "Correct! Great work!",
  "Sorry, that is incorrect.",
  "Please enter an answer.",
] as const;

export type ClientString = (typeof CLIENT_STRINGS)[number];
