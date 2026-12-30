"use client";

import { RequireSignIn } from "@/components/onboarding/require-sign-in";
import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QuestionShell } from "@/components/onboarding/question-shell";
import { QUESTIONS, TOTAL_QUESTIONS } from "@/lib/onboarding/questions";
import { countAnswered, loadProgress, pageAfterLogin } from "@/lib/onboarding/progress";
import { firstName, loadUser } from "@/lib/onboarding/user";

const noSubscribe = () => () => {};

export default function ResumePage() {
  // Saved answers live in the browser, so wait until we're in the browser to read them.
  const inBrowser = useSyncExternalStore(noSubscribe, () => true, () => false);
  return inBrowser ? (
    <RequireSignIn>
      <WelcomeBack />
    </RequireSignIn>
  ) : null;
}

function encouragement(answered: number) {
  if (answered >= TOTAL_QUESTIONS) return "You’ve answered every question.";
  if (answered * 2 === TOTAL_QUESTIONS) return "You’re halfway through.";
  if (answered * 2 > TOTAL_QUESTIONS) return "You’re nearly there.";
  return "Good start.";
}

function WelcomeBack() {
  const router = useRouter();
  const progress = loadProgress();
  const target = pageAfterLogin(progress);

  // Only people who stopped partway belong here.
  useEffect(() => {
    if (target !== "/resume") router.replace(target);
  }, [router, target]);

  if (!progress || target !== "/resume") return null;

  const answered = countAnswered(progress.answers);
  const allAnswered = answered >= TOTAL_QUESTIONS;
  const next = QUESTIONS[progress.currentId] ?? QUESTIONS.journey;
  const name = firstName(loadUser());

  return (
    <QuestionShell
      label={allAnswered ? "Review your answers" : `Question ${next.number} out of ${TOTAL_QUESTIONS}`}
      progress={allAnswered ? 1 : next.number / TOTAL_QUESTIONS}
    >
      <div className="mx-auto max-w-[640px]">
        <h1 className="text-[28px] font-semibold text-[#27272a]">
          Welcome back{name ? `, ${name}` : ""}
        </h1>
        <p className="mt-1.5 text-sm text-[#6b7470]">
          {encouragement(answered)} Your answers so far are saved.
        </p>

        <div className="mt-6 rounded-lg border border-ob-accent-732 bg-white px-6 py-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#5f6b63]">
            {allAnswered ? "Next step" : "Next question"}
          </p>
          <p className="mt-2 text-lg font-semibold text-[#27272a]">
            {allAnswered ? "Review your answers" : next.title}
          </p>
          <p className="mt-2 text-sm text-[#6b7470]">
            {answered} of {TOTAL_QUESTIONS} questions answered
          </p>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-ob-accent-888">
            <div
              className="h-full rounded-full bg-ob-brand"
              style={{ width: `${Math.round((answered / TOTAL_QUESTIONS) * 100)}%` }}
            />
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <Link
            href={allAnswered ? "/review" : "/questions"}
            className="rounded-md bg-ob-brand px-5 py-2.5 text-[13px] font-semibold text-white hover:bg-ob-brand-394 focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand focus-visible:ring-offset-2"
          >
            Continue where I left off
          </Link>
          <Link
            href="/review"
            className="rounded-md border border-ob-accent-732 bg-white px-5 py-2.5 text-[13px] font-semibold text-ob-brand-406 hover:bg-ob-accent-972 focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand"
          >
            Review my answers
          </Link>
        </div>
      </div>
    </QuestionShell>
  );
}
