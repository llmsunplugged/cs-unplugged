// Learners' saved attempts. The Django site kept these in the session
// (SaveAttemptView); here they live in the browser's localStorage, keyed the
// same way: challenge slug, then language.

import { isRecord } from "./guards";

export type AttemptStatus = "started" | "passed" | "failed";

export interface Attempt {
  status: AttemptStatus;
  code: string;
}

export type Attempts = Record<string, Record<string, Attempt>>;

const KEY = "csu:saved-attempts";

const isAttempt = (value: unknown): value is Attempt =>
  isRecord(value) &&
  (value.status === "started" || value.status === "passed" || value.status === "failed") &&
  typeof value.code === "string";

// a malformed save (from an older version, or hand-edited) is dropped, not trusted
const isAttempts = (value: unknown): value is Attempts =>
  isRecord(value) &&
  Object.values(value).every(
    (byLanguage) => isRecord(byLanguage) && Object.values(byLanguage).every(isAttempt),
  );

/**
 * The attempts with one more recorded. A "started" save never downgrades a
 * challenge already tested, and an empty program is not worth keeping.
 */
export function recordAttempt(
  attempts: Attempts,
  challenge: string,
  language: string,
  attempt: Attempt,
): Attempts {
  const tested = attempts[challenge]?.[language]?.status;
  if (
    attempt.code === "" ||
    (attempt.status === "started" && (tested === "passed" || tested === "failed"))
  ) {
    // keep the newer code even when the status stands
    return tested && attempt.code !== ""
      ? {
          ...attempts,
          [challenge]: {
            ...attempts[challenge],
            [language]: { status: tested, code: attempt.code },
          },
        }
      : attempts;
  }
  return { ...attempts, [challenge]: { ...attempts[challenge], [language]: attempt } };
}

export function loadAttempts(): Attempts {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return isAttempts(saved) ? saved : {};
  } catch {
    return {};
  }
}

export function saveAttempt(challenge: string, language: string, attempt: Attempt): Attempts {
  const attempts = recordAttempt(loadAttempts(), challenge, language, attempt);
  try {
    localStorage.setItem(KEY, JSON.stringify(attempts));
  } catch {
    // storage full or blocked: the attempt just isn't kept
  }
  return attempts;
}
