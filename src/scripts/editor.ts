// The Plugging it in code editor: a typed-Python or block-based editor, the
// Pyodide runner behind the "Test code" button, and attempts kept in
// localStorage.

import { type AttemptStatus, loadAttempts, saveAttempt } from "../lib/attempts";
import type { TestCase, Verdict } from "../lib/runner/check";
import { runTestCases, warmUp } from "../lib/runner/client";
import { isRecord } from "../lib/guards";
import { ui } from "./ui";

/** What either kind of editor gives the page. */
export interface ProgramEditor {
  /** The attempt as it is kept in localStorage. */
  saved: () => string;
  /** The Python the "Download" button hands over. */
  download: () => string;
  /** The Python to run against the test cases. */
  program: () => string;
}

interface EditorData {
  challenge: string;
  language: string;
  testCases: TestCase[];
}

const isTestCase = (value: unknown): value is TestCase =>
  isRecord(value) &&
  typeof value.id === "number" &&
  (value.type === "input" || value.type === "function") &&
  typeof value.given === "string" &&
  typeof value.expected === "string";

const isEditorData = (value: unknown): value is EditorData =>
  isRecord(value) &&
  typeof value.challenge === "string" &&
  typeof value.language === "string" &&
  Array.isArray(value.testCases) &&
  value.testCases.every(isTestCase);

const parsedData: unknown = JSON.parse(document.querySelector("#editor-data")!.textContent);
if (!isEditorData(parsedData)) throw new Error("#editor-data is not a challenge's editor data");
const data = parsedData;
const checkButton = document.querySelector<HTMLButtonElement>("#check")!;
const downloadButton = document.querySelector<HTMLButtonElement>("#download")!;
const status = document.querySelector<HTMLElement>("#runner-status")!;

const STATUS_LABELS: Record<AttemptStatus, string> = {
  started: ui("Started"),
  passed: ui("Correct"),
  failed: ui("Incorrect"),
};

function showAttempts() {
  const attempts = loadAttempts();
  for (const badge of document.querySelectorAll<HTMLElement>("[data-attempt]")) {
    const attempt = attempts[badge.dataset.attempt!]?.[data.language];
    badge.textContent = attempt ? STATUS_LABELS[attempt.status] : ui("Not started");
    badge.dataset.status = attempt?.status ?? "none";
  }
}

const save = (attemptStatus: AttemptStatus) => {
  saveAttempt(data.challenge, data.language, {
    status: attemptStatus,
    code: editor.saved(),
  });
  showAttempts();
};

let saveTimer: ReturnType<typeof setTimeout> | undefined;
// each editor is its own chunk, so a page loads only the one it shows
const { createEditor } =
  data.language === "python" ? await import("./editor-python") : await import("./editor-blocks");
const editor = createEditor(loadAttempts()[data.challenge]?.[data.language]?.code ?? "", () => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 1000, "started");
});
showAttempts();

function showVerdict(verdict: Verdict) {
  const row = document.querySelector<HTMLElement>(`[data-test-case="${verdict.id}"]`)!;
  row.dataset.status = verdict.status;
  row.querySelector("[data-cell=status]")!.textContent = verdict.status;
  row.querySelector("[data-cell=output]")!.textContent = verdict.output;
  row.querySelector("[data-cell=help]")!.textContent = verdict.help;
}

const showLoadFailure = () => {
  status.textContent = ui("Python could not be loaded. Check your connection and reload the page.");
};

checkButton.addEventListener("click", async () => {
  checkButton.disabled = true;
  status.textContent = ui("Running your code…");
  let verdicts: Verdict[];
  try {
    verdicts = await runTestCases(editor.program(), data.testCases);
  } catch {
    // Python is loaded again after a time limit stops it
    showLoadFailure();
    return;
  }
  verdicts.forEach(showVerdict);
  const passed = verdicts.every((verdict) => verdict.status === "Passed");
  clearTimeout(saveTimer);
  save(passed ? "passed" : "failed");
  status.textContent = passed ? ui("All tests passed.") : ui("Some tests did not pass.");
  checkButton.disabled = false;
});

downloadButton.addEventListener("click", () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([editor.download()], { type: "text/x-python" }));
  link.download = `${data.challenge}.py`;
  link.click();
  URL.revokeObjectURL(link.href);
});

// fetch Python while the learner reads the challenge
status.textContent = ui("Loading Python…");
checkButton.disabled = true;
try {
  await warmUp();
  status.textContent = ui("Python is ready.");
  checkButton.disabled = false;
} catch {
  showLoadFailure();
}
