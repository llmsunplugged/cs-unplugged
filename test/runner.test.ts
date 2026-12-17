import { loadPyodide } from "pyodide";
import { beforeAll, describe, expect, it } from "vitest";
import { getTopics, solutionCode } from "../src/lib/content";
import { judge, programFor, type TestCase } from "../src/lib/runner/check";
import { installHarness, type RunResult } from "../src/lib/runner/harness";

let run: (source: string, stdin: string) => RunResult;

beforeAll(async () => {
  run = installHarness(await loadPyodide());
});

const check = (code: string, testCase: TestCase) => {
  const { source, stdin } = programFor(code, testCase);
  return judge(testCase, run(source, stdin));
};

describe("the Python harness", () => {
  const echo: TestCase = { id: 1, type: "input", given: "7", expected: "You typed 7" };

  it("passes a program whose output matches, ignoring the input prompt", () => {
    expect(check('print("You typed " + input("Type a number: "))', echo).status).toBe("Passed");
  });

  it("ignores a prompt built by an expression", () => {
    const program = 'n = 1\nprint("You typed " + input("Number " + str(n) + " (1-9): "))';
    expect(check(program, echo).status).toBe("Passed");
  });

  it("leaves a learner's own function whose name ends in input alone", () => {
    const program = 'def my_input(text):\n    return text\nprint("You typed " + my_input("7"))';
    expect(check(program, echo).status).toBe("Passed");
  });

  it("reports reading more input than there is, at the learner's line", () => {
    const verdict = check('input()\ninput("More? ")', echo);
    expect(verdict.status).toBe("Error");
    expect(verdict.output).toContain('File "test.py", line 2');
    expect(verdict.output).toContain("EOFError");
    expect(verdict.output).not.toContain("read_input");
  });

  it("fails a program whose output differs", () => {
    const verdict = check('print("You typed", int(input()) + 1)', echo);
    expect(verdict).toMatchObject({ status: "Failed", output: "You typed 8\n" });
  });

  it("reports a syntax error without running anything", () => {
    const verdict = check('print("before")\nprint("You typed " + input()', echo);
    expect(verdict.status).toBe("Syntax Error");
    expect(verdict.output).toContain("SyntaxError");
  });

  it("reports a runtime error with a traceback that starts in the program", () => {
    const verdict = check("print(undefined_name)", echo);
    expect(verdict.status).toBe("Error");
    expect(verdict.output).toContain('File "test.py", line 1');
    expect(verdict.output).toContain("NameError");
    expect(verdict.output).not.toContain("run_program");
  });

  it("appends the call for a function test case", () => {
    const hello: TestCase = {
      id: 1,
      type: "function",
      given: 'hello("World")',
      expected: "Hello World",
    };
    expect(check('def hello(name):\n    print("Hello " + name)', hello).status).toBe("Passed");
  });

  it("starts each run with fresh globals and fresh stdin", () => {
    check("leaked = 1", echo);
    expect(check("print(leaked)", echo).status).toBe("Error");
    expect(check('print("You typed " + input())', echo).status).toBe("Passed");
  });
});

describe("every challenge with test cases", () => {
  const challenges = getTopics("en")
    .flatMap((topic) => topic.challenges)
    .filter((challenge) => challenge.testCases.length > 0);

  it("covers the Binary numbers challenges", () => {
    expect(challenges.length).toBeGreaterThanOrEqual(23);
  });

  // upstream solutions that do not pass their own test cases
  const BROKEN_UPSTREAM: Record<string, string> = {
    "binary-numbers/left-right-given-largest":
      "divides with /, so prints 32.0 where the test expects 32",
  };

  for (const challenge of challenges) {
    const solution = solutionCode("en", challenge, "python");
    const name = `${challenge.topic}/${challenge.slug}`;
    // a challenge with no Python implementation never reaches the editor
    const test = solution ? (name in BROKEN_UPSTREAM ? it.fails : it) : it.skip;
    test(`${name}: the published solution passes`, () => {
      for (const testCase of challenge.testCases) {
        expect(check(solution!, testCase), `test case ${testCase.id}`).toMatchObject({
          status: "Passed",
        });
      }
    });
  }
});
