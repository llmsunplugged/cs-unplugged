// The "Arnold's challenges" answer check and the learner's saved answers.
// Pure functions over plain data, so the page script and the tests share them.
// The check is the Django site's (static/js/at-home-challenges.js): trim the
// answer, lower-case it, and drop the single space after any comma.

import { isRecord } from "./guards";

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

const isChallengeAttempt = (value: unknown): value is ChallengeAttempt =>
  isRecord(value) && typeof value.answer === "string" && typeof value.correct === "boolean";

// a malformed save (from an older version, or hand-edited) is dropped, not trusted
const isProgress = (value: unknown): value is ChallengeProgress =>
  isRecord(value) &&
  Object.values(value).every(
    (byChallenge) => isRecord(byChallenge) && Object.values(byChallenge).every(isChallengeAttempt),
  );

export function loadChallengeProgress(): ChallengeProgress {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return isProgress(saved) ? saved : {};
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
