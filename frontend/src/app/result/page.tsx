"use client";

import { RequireSignIn } from "@/components/onboarding/require-sign-in";
import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QuestionShell } from "@/components/onboarding/question-shell";
import { loadProgress } from "@/lib/onboarding/progress";
import { summarise } from "@/lib/onboarding/summary";
import { businessName, loadUser } from "@/lib/onboarding/user";

const noSubscribe = () => () => {};

export default function ResultPage() {
  // Saved answers live in the browser, so wait until we're in the browser to read them.
  const inBrowser = useSyncExternalStore(noSubscribe, () => true, () => false);
  return inBrowser ? (
    <RequireSignIn>
      <Result />
    </RequireSignIn>
  ) : null;
}

function Result() {
  const router = useRouter();
  const progress = loadProgress();
  const finished = Boolean(progress?.completed);

  // Only people who confirmed on Review belong here.
  useEffect(() => {
    if (!finished) router.replace(progress ? "/review" : "/questions");
  }, [finished, progress, router]);

  if (!progress || !finished) return null;

  const { cards, focus } = summarise(progress.answers);
  const business = businessName(loadUser());

  return (
    <QuestionShell label="All done" progress={1}>
      <div className="mx-auto max-w-[640px]">
        <h1 className="text-[28px] font-semibold text-[#27272a]">Here&apos;s what we learned about {business}</h1>
        <p className="mt-1.5 text-sm text-[#6b7470]">We use this to choose the planning steps that fit your business.</p>

        <dl className="mt-6 grid gap-4 sm:grid-cols-2">
          {cards.map((card) => (
            <div key={card.label} className="rounded-lg border border-ob-accent-919 bg-white px-5 py-5">
              <dt className="text-xs font-semibold uppercase tracking-wide text-[#5f6b63]">{card.label}</dt>
              <dd className="mt-1.5 text-xl font-semibold text-[#27272a]">{card.value}</dd>
              {card.detail && <dd className="mt-1.5 text-sm text-[#6b7470]">{card.detail}</dd>}
            </div>
          ))}
        </dl>

        <h2 className="mt-8 text-[15px] font-semibold text-[#27272a]">Your dashboard will focus on</h2>
        <ul className="mt-3 flex flex-wrap gap-2.5">
          {focus.map((module) => (
            <li key={module} className="rounded-full bg-ob-accent-924 px-4 py-1.5 text-sm font-semibold text-ob-brand-406">
              {module}
            </li>
          ))}
        </ul>

        <div className="mt-8 flex gap-3">
          <Link
            href="/dashboard"
            className="rounded-md bg-ob-brand px-5 py-2.5 text-[13px] font-semibold text-white hover:bg-ob-brand-394 focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand focus-visible:ring-offset-2"
          >
            Build my dashboard
          </Link>
          <Link
            href="/review"
            className="rounded-md border border-ob-accent-732 bg-white px-5 py-2.5 text-[13px] font-semibold text-ob-brand-406 hover:bg-ob-accent-972 focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand"
          >
            Back to review
          </Link>
        </div>
      </div>
    </QuestionShell>
  );
}
