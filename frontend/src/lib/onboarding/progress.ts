// Saves questionnaire progress in the browser until the backend exists.
// Review, Result, Resume and the Dashboard read it back with loadProgress().
// Each account has its own copy (stored under the signed-in email).
import { QUESTIONS, getSteps, isAnswered, type Answers } from "./questions";
import { accountKey } from "./session";

export type Progress = {
  answers: Answers;
  currentId: string; // the question the user is on
  completed?: boolean; // set when they confirm on Review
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
    // Private mode or storage full: the questionnaire still works, it just won't remember.
  }
}

/** How many of the 10 numbered questions have an answer (Question 3's screens count once). */
export function countAnswered(answers: Answers): number {
  const numbers = new Set<number>();
  for (const id of getSteps(answers)) {
    const question = QUESTIONS[id];
    if (question && isAnswered(question, answers)) numbers.add(question.number);
  }
  return numbers.size;
}

/** Where to send someone after they log in. */
export function pageAfterLogin(progress: Progress | null): string {
  if (progress?.completed) return "/dashboard";
  if (progress && countAnswered(progress.answers) > 0) return "/resume";
  return "/questions";
}
