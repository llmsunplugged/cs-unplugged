// Turns a program run into a test-case verdict. This is the comparison the
// Django site did in static/js/test-code.js, with the same wording.

import type { RunResult } from "./harness";

export interface TestCase {
  id: number;
  /** "input" feeds `given` to stdin; "function" appends it to the program. */
  type: "input" | "function";
  given: string;
  expected: string;
}

export type Status = "Passed" | "Failed" | "Syntax Error" | "Time limit exceeded" | "Error";

export interface Verdict {
  id: number;
  status: Status;
  output: string;
  help: string;
}

/** Seconds a test case may run before it counts as an infinite loop. */
export const TIME_LIMIT_SECONDS = 5;

const HELP: Record<Exclude<Status, "Passed">, string> = {
  Failed:
    "Looks like your code was run successfully but didn’t match the expected output. Have a look at the ‘Expected Output’ and the ‘Received Output’. See if you can spot the differences!",
  "Syntax Error":
    "Oops, looks like there’s a spelling mistake or wrong character in your code. Try looking and see if you can find it! It might be a missing (parentheses) or a missing “quote mark”.",
  "Time limit exceeded":
    "Looks like your code took too long to run. Maybe you have an infinite loop somewhere in your code?",
  Error:
    "Something went wrong when we tried to run your code. Have a look at the error output and see if you can solve this mystery error.",
};

/**
 * Blank every `input()` prompt, so the prompt text never reaches the output
 * that is compared with the expected output.
 */
export function blankInputPrompts(code: string): string {
  return code.replaceAll(/(input\("[^"]+"\)|input\('[^']+'\)|input\([^)]+\))/gm, "input()");
}

/** The program and stdin to run for one test case. */
export function programFor(code: string, testCase: TestCase): { source: string; stdin: string } {
  return testCase.type === "function"
    ? { source: `${code}\n${testCase.given}`, stdin: "" }
    : { source: code, stdin: testCase.given };
}

export function judge(testCase: TestCase, result: RunResult): Verdict {
  const verdict = (status: Status, output: string): Verdict => ({
    id: testCase.id,
    status,
    output,
    help: status === "Passed" ? "" : HELP[status],
  });
  switch (result.outcome) {
    case "ran": {
      const output = result.stdout.replace(/\n$/, "");
      return output === testCase.expected
        ? verdict("Passed", output)
        : verdict("Failed", result.stdout);
    }
    case "syntax-error":
      return verdict("Syntax Error", result.detail);
    case "timeout":
      return verdict("Time limit exceeded", "");
    default:
      return verdict("Error", result.detail);
  }
}
