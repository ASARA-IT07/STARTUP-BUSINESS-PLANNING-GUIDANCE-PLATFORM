import { QUESTIONS, getSteps, isAnswered, type Answers } from "./questions";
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
  try {
    const key = accountKey(BASE);
    if (key) window.localStorage.setItem(key, JSON.stringify(progress));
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
