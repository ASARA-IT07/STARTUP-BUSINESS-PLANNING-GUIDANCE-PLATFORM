"use client";

import { RequireSignIn } from "@/components/onboarding/require-sign-in";
import { useCallback, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QuestionShell } from "@/components/onboarding/question-shell";
import { SaveExitDialog } from "@/components/onboarding/save-exit-dialog";
import { QUESTIONS, answerLabel, getSteps, isAnswered } from "@/lib/onboarding/questions";
import { loadProgress, saveProgress } from "@/lib/onboarding/progress";

const noSubscribe = () => () => {};

export default function ReviewPage() {
  // Saved answers live in the browser, so wait until we're in the browser to read them.
  const inBrowser = useSyncExternalStore(noSubscribe, () => true, () => false);
  return inBrowser ? (
    <RequireSignIn>
      <Review />
    </RequireSignIn>
  ) : null;
}

function Review() {
  const router = useRouter();
  const [progress] = useState(() => loadProgress() ?? { answers: {}, currentId: "journey" });
  const [showSaveExit, setShowSaveExit] = useState(false);
  const closeSaveExit = useCallback(() => setShowSaveExit(false), []);

  const { answers } = progress;
  const rows = getSteps(answers).map((id) => QUESTIONS[id]);
  const missing = rows.filter((q) => !isAnswered(q, answers));
  const lastQuestion = rows[rows.length - 1];

  function confirm() {
    if (missing.length > 0) return;
    saveProgress({ ...progress, currentId: lastQuestion.id, completed: true });
    router.push("/result");
  }

  function goBack() {
    saveProgress({ ...progress, currentId: lastQuestion.id });
    router.push("/questions");
  }

  function saveAndExit() {
    router.push("/logout"); // save and exit = sign out; answers stay saved with the account
  }

  return (
    <QuestionShell label="Review your answers" progress={1} onSaveAndExit={() => setShowSaveExit(true)}>
      <div className="mx-auto max-w-[840px]">
        <h1 className="text-[28px] font-semibold text-[#27272a]">Review your answers</h1>
        <p className="mt-1.5 text-sm text-[#6b7470]">Check everything before we build your dashboard.</p>
        <h2 className="mt-5 text-[15px] font-semibold text-[#27272a]">Your answers</h2>

        <div className="mt-5 rounded-xl border border-ob-accent-919 bg-white px-4 py-2">
          <dl className="divide-y divide-ob-accent-937">
            {rows.map((q) => {
              const label = answerLabel(q, answers);
              return (
                <div
                  key={q.id}
                  className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 px-2 py-4 md:grid-cols-[1fr_1fr_auto] md:px-4 md:py-5"
                >
                  <dt className="col-span-2 text-[15px] text-[#4b5550] md:col-span-1">{q.title}</dt>
                  <dd className={`text-[15px] ${label ? "font-semibold text-[#27272a]" : "italic text-[#b3261e]"}`}>
                    {label || "Not answered yet"}
                  </dd>
                  <dd>
                    <Link
                      href={`/questions?edit=${q.id}`}
                      aria-label={`${label ? "Edit" : "Answer"}: ${q.title}`}
                      className="text-[15px] font-semibold text-ob-brand hover:underline"
                    >
                      {label ? "Edit" : "Answer"}
                    </Link>
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>

        {missing.length > 0 && (
          <p className="mt-4 text-sm font-semibold text-[#b3261e]">
            Answer {missing.length === 1 ? "1 more question" : `${missing.length} more questions`} to build your
            dashboard.
          </p>
        )}

        <div className="mt-5 flex gap-4">
          <button
            type="button"
            onClick={confirm}
            disabled={missing.length > 0}
            className="rounded-md bg-ob-brand px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-ob-brand-394 focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Confirm and build my dashboard
          </button>
          <button
            type="button"
            onClick={goBack}
            className="rounded-md border border-ob-accent-732 bg-white px-4 py-2.5 text-[13px] font-semibold text-ob-brand-406 hover:bg-ob-accent-972 focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand"
          >
            Back
          </button>
        </div>
      </div>

      {showSaveExit && <SaveExitDialog resumeAt="your review" onSave={saveAndExit} onCancel={closeSaveExit} />}
    </QuestionShell>
  );
}
