// The Plugging it in code editor: CodeMirror over the page's <textarea>, the
// Pyodide runner behind the "Test code" button, and attempts kept in
// localStorage.

import { indentWithTab } from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { indentUnit } from "@codemirror/language";
import { keymap } from "@codemirror/view";
import { basicSetup, EditorView } from "codemirror";
import { type AttemptStatus, loadAttempts, saveAttempt } from "../lib/attempts";
import { blankInputPrompts, type TestCase, type Verdict } from "../lib/runner/check";
import { runTestCases, warmUp } from "../lib/runner/client";

interface EditorData {
  challenge: string;
  language: string;
  testCases: TestCase[];
}

const data = JSON.parse(document.querySelector("#editor-data")!.textContent) as EditorData;
const textarea = document.querySelector<HTMLTextAreaElement>("#code")!;
const checkButton = document.querySelector<HTMLButtonElement>("#check")!;
const downloadButton = document.querySelector<HTMLButtonElement>("#download")!;
const status = document.querySelector<HTMLElement>("#runner-status")!;

const STATUS_LABELS: Record<AttemptStatus, string> = {
  started: "Started",
  passed: "Correct",
  failed: "Incorrect",
};

function showAttempts() {
  const attempts = loadAttempts();
  for (const badge of document.querySelectorAll<HTMLElement>("[data-attempt]")) {
    const attempt = attempts[badge.dataset.attempt!]?.[data.language];
    badge.textContent = attempt ? STATUS_LABELS[attempt.status] : "Not started";
    badge.dataset.status = attempt?.status ?? "none";
  }
}

const save = (attemptStatus: AttemptStatus) => {
  saveAttempt(data.challenge, data.language, {
    status: attemptStatus,
    code: view.state.doc.toString(),
  });
  showAttempts();
};

let saveTimer: ReturnType<typeof setTimeout> | undefined;
const view = new EditorView({
  doc: loadAttempts()[data.challenge]?.[data.language]?.code ?? "",
  extensions: [
    basicSetup,
    python(),
    indentUnit.of("    "),
    keymap.of([indentWithTab]),
    EditorView.updateListener.of((update) => {
      if (!update.docChanged) return;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(save, 1000, "started");
    }),
  ],
});
textarea.hidden = true;
textarea.after(view.dom);
showAttempts();

function showVerdict(verdict: Verdict) {
  const row = document.querySelector<HTMLElement>(`[data-test-case="${verdict.id}"]`)!;
  row.dataset.status = verdict.status;
  row.querySelector("[data-cell=status]")!.textContent = verdict.status;
  row.querySelector("[data-cell=output]")!.textContent = verdict.output;
  row.querySelector("[data-cell=help]")!.textContent = verdict.help;
}

checkButton.addEventListener("click", async () => {
  checkButton.disabled = true;
  status.textContent = "Running your code…";
  // the prompt text of input("...") would otherwise count as output
  const verdicts = await runTestCases(blankInputPrompts(view.state.doc.toString()), data.testCases);
  verdicts.forEach(showVerdict);
  const passed = verdicts.every((verdict) => verdict.status === "Passed");
  clearTimeout(saveTimer);
  save(passed ? "passed" : "failed");
  status.textContent = passed ? "All tests passed." : "Some tests did not pass.";
  checkButton.disabled = false;
});

downloadButton.addEventListener("click", () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([view.state.doc.toString()], { type: "text/x-python" }));
  link.download = `${data.challenge}.py`;
  link.click();
  URL.revokeObjectURL(link.href);
});

// fetch Python while the learner reads the challenge
status.textContent = "Loading Python…";
checkButton.disabled = true;
try {
  await warmUp();
  status.textContent = "Python is ready.";
  checkButton.disabled = false;
} catch {
  status.textContent = "Python could not be loaded. Check your connection and reload the page.";
}
