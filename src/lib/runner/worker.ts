// Runs learners' Python in a Web Worker, so the page can stop an infinite
// loop by terminating the worker.

import { version } from "pyodide/package.json";
import { installHarness, type RunResult } from "./harness";

export interface RunRequest {
  id: number;
  source: string;
  stdin: string;
}

export type WorkerMessage =
  | { type: "ready" }
  | { type: "failed"; reason: string }
  | { type: "result"; id: number; result: RunResult };

// Pyodide is served from this site's own origin (school network filters
// block public CDNs); scripts/prepare-public.ts copies it to public/pyodide/.
const indexURL = new URL(`/pyodide/${version}/`, self.location.origin).href;

const ready = (async () => {
  const { loadPyodide } = await import(/* @vite-ignore */ `${indexURL}pyodide.mjs`);
  const run = installHarness(await loadPyodide({ indexURL }));
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a Worker has no target origin
  self.postMessage({ type: "ready" } satisfies WorkerMessage);
  return run;
})();

// a rejection in here never reaches the page as the worker's "error" event
ready.catch((error: unknown) => {
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a Worker has no target origin
  self.postMessage({ type: "failed", reason: String(error) } satisfies WorkerMessage);
});

self.addEventListener("message", async (event: MessageEvent<RunRequest>) => {
  const run = await ready;
  const { id, source, stdin } = event.data;
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a Worker has no target origin
  self.postMessage({ type: "result", id, result: run(source, stdin) } satisfies WorkerMessage);
});
