// The interface strings the browser scripts show, by the script that shows
// them. A page names its script's set (Page.astro's `strings`), which writes
// the translations into the page (#ui-strings) for src/scripts/ui.ts to read,
// so the gettext catalogues never reach the client bundle.

export const CLIENT_STRINGS = {
  search: [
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
  ],
  editor: [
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
    // a test case's result, and what to try next (src/lib/runner/check.ts)
    "Passed",
    "Failed",
    "Syntax Error",
    "Time limit exceeded",
    "Error",
    "Looks like your code was run successfully but didn’t match the expected output. Have a look at the ‘Expected Output’ and the ‘Received Output’. See if you can spot the differences!",
    "Oops, looks like there’s a spelling mistake or wrong character in your code. Try looking and see if you can find it! It might be a missing (parentheses) or a missing “quote mark”.",
    "Looks like your code took too long to run. Maybe you have an infinite loop somewhere in your code?",
    "Something went wrong when we tried to run your code. Have a look at the error output and see if you can solve this mystery error.",
  ],
  atHomeChallenges: [
    "Correct! Great work!",
    "Sorry, that is incorrect.",
    "Please enter an answer.",
  ],
} as const;

export type ClientScript = keyof typeof CLIENT_STRINGS;
export type ClientString = (typeof CLIENT_STRINGS)[ClientScript][number];
