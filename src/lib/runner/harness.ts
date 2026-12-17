// The Python side of the challenge runner, shared by the browser worker and
// the Node tests. It reports the outcomes the Jobe server used to: the
// program ran, it failed to compile, or it raised.

import type { PyodideInterface } from "pyodide";

export const HARNESS = `
import io
import sys
import traceback
import warnings


def read_input(prompt=""):
    # the prompt is dropped, so it never counts as part of the program's output
    return input()


def run_program(source, stdin_text):
    try:
        # compiler warnings went nowhere a learner saw on the Jobe server either
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            code = compile(source, "test.py", "exec")
    except SyntaxError as error:
        return {"outcome": "syntax-error", "stdout": "", "detail": "".join(traceback.format_exception_only(error))}

    stdin, stdout, stderr = sys.stdin, sys.stdout, sys.stderr
    captured = io.StringIO()
    sys.stdin, sys.stdout, sys.stderr = io.StringIO(stdin_text), captured, captured
    try:
        exec(code, {"__name__": "__main__", "input": read_input})
    except SystemExit:
        pass
    except BaseException as error:
        # leave this harness's own frames out of the traceback
        report = traceback.TracebackException.from_exception(error)
        report.stack = traceback.StackSummary.from_list(
            [frame for frame in report.stack if frame.filename != run_program.__code__.co_filename]
        )
        return {"outcome": "error", "stdout": captured.getvalue(), "detail": "".join(report.format())}
    finally:
        sys.stdin, sys.stdout, sys.stderr = stdin, stdout, stderr
    return {"outcome": "ran", "stdout": captured.getvalue(), "detail": ""}
`;

export interface RunResult {
  outcome: "ran" | "syntax-error" | "error" | "timeout";
  stdout: string;
  /** Compiler message or traceback; empty when the program ran. */
  detail: string;
}

type RunProgram = (
  source: string,
  stdin: string,
) => { toJs(options: object): RunResult; destroy(): void };

/** Install the harness into a Pyodide interpreter and return its entry point. */
export function installHarness(
  pyodide: PyodideInterface,
): (source: string, stdin: string) => RunResult {
  pyodide.runPython(HARNESS);
  const runProgram: RunProgram | undefined = pyodide.globals.get("run_program");
  if (typeof runProgram !== "function")
    throw new Error("the Python harness defines no run_program");
  return (source, stdin) => {
    const proxy = runProgram(source, stdin);
    const result = proxy.toJs({ dict_converter: Object.fromEntries });
    proxy.destroy();
    return result;
  };
}
