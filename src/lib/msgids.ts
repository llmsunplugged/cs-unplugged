// What scripts/extract-strings.ts needs beside the calls themselves. No
// imports, so the script can load it.

// this site's wording of a string, where it differs from the msgid upstream
// translated
export const ALIASES: Record<string, string> = {
  "Contact us": "Contact Us",
  "Curriculum area": "Curriculum Area",
  Challenge: "Challenge ",
  "Challenge level:": "Challenge Level:",
  "Computational thinking": "Computational Thinking",
  "Curriculum areas": "Curriculum Areas",
  "Curriculum integration": "Curriculum Integration",
  "Curriculum integrations": "Curriculum Integrations",
  "Extra challenge": "Extra Challenge",
  "Next challenge": "Next Challenge",
  "Previous challenge": "Previous Challenge",
  "Programming challenge": "Programming Challenge",
  "Programming reminders": "Programming Reminders",
  "Try this challenge out in Plugging it in": "Try this challenge out in Plugging it in!",
  "What’s it all about?": "What's it all about?",
};

/**
 * Marks a msgid that is translated later, where `t()` is called with a
 * variable (gettext's `gettext_noop`), so the extraction script still finds it.
 */
export const msg = <T extends string>(msgid: T) => msgid;
