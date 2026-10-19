// Arnold's challenges: checks each typed answer in the browser and keeps the
// learner's answers in localStorage (src/lib/at-home-answers.ts).

import {
  checkAnswer,
  loadChallengeProgress,
  saveChallengeAttempt,
  type Verdict,
} from "../lib/at-home-answers";
import { ui } from "./ui";

const FEEDBACK: Record<Verdict, string> = {
  correct: ui("Correct! Great work!"),
  incorrect: ui("Sorry, that is incorrect."),
  empty: ui("Please enter an answer."),
};

const activity = document.querySelector<HTMLElement>(".challenges")?.dataset.activity ?? "";
const progress = loadChallengeProgress()[activity] ?? {};

function show(form: HTMLFormElement, verdict: Verdict) {
  const input = form.querySelector("input")!;
  const feedback = form.querySelector<HTMLElement>(".challenge__feedback")!;
  form.dataset.state = verdict;
  feedback.textContent = FEEDBACK[verdict];
  input.setAttribute("aria-invalid", String(verdict !== "correct"));
  if (verdict === "correct") {
    input.readOnly = true;
    form.querySelector("button")!.hidden = true;
  }
}

for (const form of document.querySelectorAll<HTMLFormElement>(".challenge__form")) {
  const input = form.querySelector("input")!;
  const { number = "", answer = "" } = form.dataset;
  form.hidden = false;

  const saved = progress[number];
  if (saved) {
    input.value = saved.answer;
    show(form, saved.correct ? "correct" : "incorrect");
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const verdict = checkAnswer(answer, input.value);
    show(form, verdict);
    if (verdict !== "empty") {
      saveChallengeAttempt(activity, number, {
        answer: input.value.trim(),
        correct: verdict === "correct",
      });
    }
  });
}
