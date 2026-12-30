"use client";

import { RequireSignIn } from "@/components/onboarding/require-sign-in";
import { Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { QuestionShell } from "@/components/onboarding/question-shell";
import { ChoiceCard } from "@/components/onboarding/choice-card";
import { SaveExitDialog } from "@/components/onboarding/save-exit-dialog";
import {
  QUESTIONS,
  TOTAL_QUESTIONS,
  getSteps,
  isAnswered,
  type Answers,
} from "@/lib/onboarding/questions";
import { loadProgress, saveProgress } from "@/lib/onboarding/progress";

const noSubscribe = () => () => {};

export default function QuestionsPage() {
  // Saved answers live in the browser, so wait until we're in the browser to read them.
  const inBrowser = useSyncExternalStore(noSubscribe, () => true, () => false);
  return inBrowser ? (
    <RequireSignIn>
      <Suspense>
        <Questionnaire />
      </Suspense>
    </RequireSignIn>
  ) : null;
}

function Questionnaire() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Pick up where the user left off.
  const [answers, setAnswers] = useState<Answers>(() => loadProgress()?.answers ?? {});
  // Opened from Review's "Edit" link, e.g. /questions?edit=customers
  const [editId] = useState(() => {
    const id = searchParams.get("edit");
    return id && QUESTIONS[id] ? id : null;
  });
  const [currentId, setCurrentId] = useState(() => {
    if (editId) return editId;
    const savedId = loadProgress()?.currentId;
    return savedId && QUESTIONS[savedId] ? savedId : "journey";
  });
  const [showSaveExit, setShowSaveExit] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  // Save after every change.
  useEffect(() => {
    saveProgress({ answers, currentId });
  }, [answers, currentId]);

  // Move keyboard and screen-reader focus to the new question.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    titleRef.current?.focus();
  }, [currentId]);

  const closeSaveExit = useCallback(() => setShowSaveExit(false), []);

  const steps = getSteps(answers);
  const stepIndex = Math.max(steps.indexOf(currentId), 0);
  const question = QUESTIONS[steps[stepIndex]];
  const answered = isAnswered(question, answers);
  const max = question.multi?.max ?? 1;
  const picked = Array.isArray(answers[question.id]) ? (answers[question.id] as string[]) : [];

  function select(value: string) {
    if (!question.multi) {
      setAnswers((prev) => ({ ...prev, [question.id]: value }));
      return;
    }
    const next = picked.includes(value)
      ? picked.filter((v) => v !== value)
      : picked.length < max
        ? [...picked, value]
        : picked;
    setAnswers((prev) => ({ ...prev, [question.id]: next }));
  }

  function goNext() {
    if (!answered) return;
    if (editId) {
      // Editing from Review: only stop at questions that now need an answer
      // (e.g. a new Question 3 after changing what you sell), then go back to Review.
      const missingId = steps.find((id) => !isAnswered(QUESTIONS[id], answers));
      if (missingId) setCurrentId(missingId);
      else router.push("/review");
      return;
    }
    const nextId = steps[stepIndex + 1];
    if (nextId) setCurrentId(nextId);
    else router.push("/review");
  }

  function goBack() {
    const prevId = steps[stepIndex - 1];
    if (prevId) setCurrentId(prevId);
  }

  function saveAndExit() {
    saveProgress({ answers, currentId: question.id });
    router.push("/logout"); // save and exit = sign out; answers stay saved with the account
  }

  return (
    <QuestionShell
      label={`Question ${question.number} out of ${TOTAL_QUESTIONS}`}
      progress={question.number / TOTAL_QUESTIONS}
      onSaveAndExit={() => setShowSaveExit(true)}
    >
      <div className={`mx-auto ${question.multi ? "max-w-[556px]" : "max-w-[640px]"}`}>
        <h1 ref={titleRef} tabIndex={-1} className="text-[28px] font-semibold text-[#27272a] outline-none">
          {question.title}
        </h1>
        <p className="mt-1.5 text-sm text-[#6b7470]">{question.help}</p>

        <div className={`mt-5 grid gap-[21px] ${question.multi ? "sm:grid-cols-2" : ""}`}>
          {question.choices.map((choice) => {
            const selected = question.multi ? picked.includes(choice.value) : answers[question.id] === choice.value;
            const full = Boolean(question.multi) && picked.length >= max && !selected;
            return (
              <ChoiceCard
                key={choice.value}
                title={choice.title}
                sub={choice.sub}
                selected={selected}
                disabled={full}
                onSelect={() => select(choice.value)}
              />
            );
          })}
        </div>

        {question.multi && (
          <p
            aria-live="polite"
            className={`mt-6 text-sm ${picked.length >= max ? "font-semibold text-ob-brand-406" : "text-[#6b7470]"}`}
          >
            {picked.length >= max
              ? `${picked.length} of ${max} selected. Unselect one to pick another.`
              : `${picked.length} of ${max} selected`}
          </p>
        )}

        <div className="mt-6 flex gap-4">
          <button
            type="button"
            onClick={goNext}
            disabled={!answered}
            className="rounded-md bg-ob-brand px-4 py-2 text-[13px] font-semibold text-white hover:bg-ob-brand-394 focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Continue
          </button>
          <button
            type="button"
            onClick={goBack}
            disabled={stepIndex === 0}
            className="rounded-md border border-ob-accent-732 bg-white px-4 py-2 text-[13px] font-semibold text-ob-brand-406 hover:bg-ob-accent-972 focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-white"
          >
            Back
          </button>
        </div>
      </div>

      {showSaveExit && (
        <SaveExitDialog resumeAt={`Question ${question.number}`} onSave={saveAndExit} onCancel={closeSaveExit} />
      )}
    </QuestionShell>
  );
}
