// Page-side driver for the Pyodide worker: one program run at a time, with
// the time limit enforced by terminating the worker.

import type { RunResult } from "./harness";
import type { RunRequest, WorkerMessage } from "./worker";
import { judge, programFor, type TestCase, TIME_LIMIT_SECONDS, type Verdict } from "./check";

interface Runner {
  worker: Worker;
  ready: Promise<void>;
}

let runner: Runner | undefined;
let nextId = 0;

function start(): Runner {
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  const ready = new Promise<void>((resolve, reject) => {
    worker.addEventListener("message", (event: MessageEvent<WorkerMessage>) => {
      if (event.data.type === "ready") resolve();
      if (event.data.type === "failed") reject(new Error(event.data.reason));
    });
    worker.addEventListener("error", (event) => reject(new Error(event.message)));
  });
  return { worker, ready };
}

/** Start loading Python ahead of the first run. */
export function warmUp(): Promise<void> {
  runner ??= start();
  return runner.ready;
}

async function run(source: string, stdin: string): Promise<RunResult> {
  await warmUp();
  const { worker } = runner!;
  const id = nextId++;
  return new Promise((resolve) => {
    const finish = (result: RunResult) => {
      clearTimeout(timer);
      worker.removeEventListener("message", onMessage);
      resolve(result);
    };
    const onMessage = (event: MessageEvent<WorkerMessage>) => {
      if (event.data.type === "result" && event.data.id === id) finish(event.data.result);
    };
    // the clock starts once Python is loaded, so a slow first load on an old
    // device is never mistaken for an infinite loop
    const timer = setTimeout(() => {
      worker.terminate();
      runner = undefined;
      finish({ outcome: "timeout", stdout: "", detail: "" });
    }, TIME_LIMIT_SECONDS * 1000);
    worker.addEventListener("message", onMessage);
    // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a Worker has no target origin
    worker.postMessage({ id, source, stdin } satisfies RunRequest);
  });
}

/** Run every test case against the program, in order. */
export async function runTestCases(code: string, testCases: TestCase[]): Promise<Verdict[]> {
  const verdicts: Verdict[] = [];
  for (const testCase of testCases) {
    const { source, stdin } = programFor(code, testCase);
    // oxlint-disable-next-line no-await-in-loop -- one interpreter, so one run at a time
    verdicts.push(judge(testCase, await run(source, stdin)));
  }
  return verdicts;
}
