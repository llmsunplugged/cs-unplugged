// The "Arnold's challenges" answer check and the learner's saved answers.
// Pure functions over plain data, so the page script and the tests share them.
// The check is the Django site's (static/js/at-home-challenges.js): trim the
// answer, lower-case it, and drop the single space after any comma.

export type Verdict = "empty" | "correct" | "incorrect";

export interface ChallengeAttempt {
  answer: string;
  correct: boolean;
}

/** Saved attempts: activity slug, then challenge number. */
export type ChallengeProgress = Record<string, Record<string, ChallengeAttempt>>;

const normalise = (answer: string) => answer.trim().toLowerCase().replaceAll(/,\s/g, ",");

/** Whether a learner's answer matches the challenge's, as upstream compared them. */
export function checkAnswer(expected: string, given: string): Verdict {
  if (given.trim() === "") return "empty";
  // upstream stores every expected answer in lower case
  return normalise(given) === expected.toLowerCase() ? "correct" : "incorrect";
}

/** The progress with one more attempt recorded. A solved challenge stays solved. */
export function recordChallengeAttempt(
  progress: ChallengeProgress,
  activity: string,
  challenge: number | string,
  attempt: ChallengeAttempt,
): ChallengeProgress {
  if (progress[activity]?.[challenge]?.correct) return progress;
  return { ...progress, [activity]: { ...progress[activity], [challenge]: attempt } };
}

const KEY = "csu:at-home-challenges";

export function loadChallengeProgress(): ChallengeProgress {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as ChallengeProgress;
  } catch {
    return {};
  }
}

export function saveChallengeAttempt(
  activity: string,
  challenge: number | string,
  attempt: ChallengeAttempt,
): ChallengeProgress {
  const progress = recordChallengeAttempt(loadChallengeProgress(), activity, challenge, attempt);
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    // storage full or blocked: the answer just isn't kept
  }
  return progress;
}
