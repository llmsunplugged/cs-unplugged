import { describe, expect, it } from "vitest";
import { recordAttempt } from "../src/lib/attempts";

describe("recordAttempt", () => {
  it("keeps attempts apart by challenge and language", () => {
    const one = recordAttempt({}, "a", "python", { status: "started", code: "x" });
    const two = recordAttempt(one, "a", "block-based", { status: "passed", code: "<xml/>" });
    expect(two).toEqual({
      a: {
        python: { status: "started", code: "x" },
        "block-based": { status: "passed", code: "<xml/>" },
      },
    });
  });

  it("does not let an edit undo a tested status, but keeps the newer code", () => {
    const tested = recordAttempt({}, "a", "python", { status: "passed", code: "old" });
    expect(recordAttempt(tested, "a", "python", { status: "started", code: "new" })).toEqual({
      a: { python: { status: "passed", code: "new" } },
    });
  });

  it("lets a later test change the status", () => {
    const tested = recordAttempt({}, "a", "python", { status: "passed", code: "x" });
    expect(
      recordAttempt(tested, "a", "python", { status: "failed", code: "y" }).a?.python?.status,
    ).toBe("failed");
  });

  it("ignores an empty program", () => {
    const tested = recordAttempt({}, "a", "python", { status: "failed", code: "x" });
    expect(recordAttempt(tested, "a", "python", { status: "started", code: "" })).toBe(tested);
    expect(recordAttempt({}, "a", "python", { status: "failed", code: "" })).toEqual({});
  });
});
