"use client";

import { CircleCheck, Circle } from "lucide-react";
import Link from "next/link";
import { Card } from "@/legal/components/ui/Card";
import { ProgressBar } from "@/legal/components/ui/Progress";
import { useBusiness } from "@/legal/context/BusinessContext";
import { useActions } from "@/legal/features/action-plan/queries";
import { useConversations } from "@/legal/features/assistant/queries";
import { useChecklist } from "@/legal/features/checklist/queries";
import { progress } from "@/legal/features/checklist/summary";
import { useReminders } from "@/legal/features/deadlines/queries";
import { useEvidenceList } from "@/legal/features/evidence/queries";
import { guideSteps } from "@/legal/features/overview/guide";

// Shown until every step is done. It waits for all the answers, so a step never
// shows as undone only because it is still loading.
export function FirstSteps() {
  const { business } = useBusiness();
  const checklist = useChecklist().data;
  const evidence = useEvidenceList().data;
  const actions = useActions().data;
  const reminders = useReminders().data;
  const conversations = useConversations().data;
  if (!checklist || !evidence || !actions || !reminders || !conversations)
    return null;

  const steps = guideSteps({
    businessKnown: business.type !== null,
    completed: progress(checklist).done,
    evidence: evidence.length,
    actions: actions.length,
    reminders: reminders.length,
    questions: conversations.length,
  });
  const done = steps.filter((step) => step.done).length;
  if (done === steps.length) return null;

  return (
    <Card title="Your first steps in Legal">
      <ProgressBar
        value={(done / steps.length) * 100}
        label={`${done} of ${steps.length} done`}
      />
      <ol className="mt-4 grid gap-3 md:grid-cols-2">
        {steps.map((step) => {
          const Icon = step.done ? CircleCheck : Circle;
          return (
            <li
              key={step.title}
              className="flex gap-3 rounded-xl border border-card-edge p-4"
            >
              <Icon
                size={22}
                aria-hidden="true"
                className={`shrink-0 ${step.done ? "text-brand" : "text-muted"}`}
              />
              <div>
                {step.done ? (
                  <p className="text-sm font-semibold text-muted">
                    {step.title}
                    <span className="sr-only"> (done)</span>
                  </p>
                ) : (
                  <Link
                    href={step.href}
                    className="text-sm font-semibold text-brand-text underline"
                  >
                    {step.title}
                  </Link>
                )}
                <p className="text-xs text-muted">{step.detail}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
