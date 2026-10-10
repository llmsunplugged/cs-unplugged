// Learners' saved attempts. The Django site kept these in the session
// (SaveAttemptView); here they live in the browser's localStorage, keyed the
// same way: challenge slug, then language.

export type AttemptStatus = "started" | "passed" | "failed";

export interface Attempt {
  status: AttemptStatus;
  code: string;
}

export type Attempts = Record<string, Record<string, Attempt>>;

const KEY = "csu:saved-attempts";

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
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Attempts;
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
