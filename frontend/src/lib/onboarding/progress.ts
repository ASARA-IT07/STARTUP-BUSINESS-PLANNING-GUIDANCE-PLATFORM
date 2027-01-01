import { QUESTIONS, getSteps, isAnswered, type Answers } from "./questions";
import { api, sendInOrder } from "./api";
import { accountKey } from "./session";

export type Progress = {
  answers: Answers;
  currentId: string;
  completed?: boolean;
};

const BASE = "asara-onboarding";

export function loadProgress(): Progress | null {
  try {
    const key = accountKey(BASE);
    const raw = key ? window.localStorage.getItem(key) : null;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Progress;
    return parsed && typeof parsed.answers === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function saveProgress(progress: Progress) {
  cacheProgress(progress);
  sendInOrder("progress", () =>
    api("/onboarding/progress", {
      method: "PUT",
      body: { answers: progress.answers, currentId: progress.currentId, completed: Boolean(progress.completed) },
    }),
  );
}

/** Keeps a copy in this browser so pages can read it straight away. */
export function cacheProgress(progress: Progress | null) {
  try {
    const key = accountKey(BASE);
    if (!key) return;
    if (progress) window.localStorage.setItem(key, JSON.stringify(progress));
    else window.localStorage.removeItem(key);
  } catch {
  }
}

export function countAnswered(answers: Answers): number {
  const numbers = new Set<number>();
  for (const id of getSteps(answers)) {
    const question = QUESTIONS[id];
    if (question && isAnswered(question, answers)) numbers.add(question.number);
  }
  return numbers.size;
}

export function pageAfterLogin(progress: Progress | null): string {
  if (progress?.completed) return "/dashboard";
  if (progress && countAnswered(progress.answers) > 0) return "/resume";
  return "/questions";
}
