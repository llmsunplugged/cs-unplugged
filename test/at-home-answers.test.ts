import { describe, expect, it } from "vitest";
import { checkAnswer, recordChallengeAttempt } from "../src/lib/at-home-answers";

describe("checkAnswer", () => {
  it("ignores case and surrounding space", () => {
    expect(checkAnswer("a2", "  A2 ")).toBe("correct");
    expect(checkAnswer("up", "UP")).toBe("correct");
  });

  it("accepts a space after each comma", () => {
    expect(checkAnswer("yes,no,yes", "Yes, no, yes")).toBe("correct");
    expect(checkAnswer("yes,no,yes", "yes,no,yes")).toBe("correct");
  });

  it("is not lenient about anything else", () => {
    expect(checkAnswer("yes,no", "yes ,no")).toBe("incorrect");
    expect(checkAnswer("01100000", "1100000")).toBe("incorrect");
    expect(checkAnswer("b4,b6,e4,e6", "b6,b4,e4,e6")).toBe("incorrect");
  });

  it("compares against an expected answer in any case", () => {
    expect(checkAnswer("B4,B6", "b4,b6")).toBe("correct");
  });

  it("reports a blank answer as empty", () => {
    expect(checkAnswer("7", "   ")).toBe("empty");
  });
});

describe("recordChallengeAttempt", () => {
  it("records the latest attempt per challenge", () => {
    let progress = recordChallengeAttempt({}, "kidbots", 1, { answer: "x", correct: false });
    progress = recordChallengeAttempt(progress, "kidbots", 1, { answer: "y", correct: false });
    expect(progress).toEqual({ kidbots: { 1: { answer: "y", correct: false } } });
  });

  it("keeps a solved challenge solved", () => {
    const solved = recordChallengeAttempt({}, "a", 2, { answer: "7", correct: true });
    expect(recordChallengeAttempt(solved, "a", 2, { answer: "8", correct: false })).toBe(solved);
  });
});
