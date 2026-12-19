"use client";

import Link from "next/link";
import { useState } from "react";
import { PriorityTag } from "@/components/legal/badges";
import { DemoRibbon } from "@/components/legal/DemoRibbon";
import { Disclaimer } from "@/components/legal/Disclaimer";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FilterChips, Select } from "@/components/ui/fields";
import { PageHeader } from "@/components/ui/layout";
import { ConfirmDialog, Modal } from "@/components/ui/overlays";
import { QueryState } from "@/components/ui/QueryState";
import { useToast } from "@/components/ui/Toast";
import { useReviewSetting } from "@/context/review-setting";
import { ActionForm } from "@/features/action-plan/ActionForm";
import {
  ACTION_STATUSES,
  byUrgency,
  PRIORITIES,
  suggestions,
  urgency,
} from "@/features/action-plan/plan";
import {
  useActionChange,
  useActions,
  type ActionChange,
} from "@/features/action-plan/queries";
import { useChecklist } from "@/features/checklist/queries";
import { ALL } from "@/features/checklist/summary";
import { useDeadlines } from "@/features/deadlines/queries";
import { ReminderButton } from "@/features/deadlines/ReminderButton";
import { useEvidenceList } from "@/features/evidence/queries";
import { todayIso } from "@/lib/dates";
import type { LegalAction } from "@/types/action";
import type { ChecklistEntry } from "@/types/requirement";
import type { ActionStatus } from "@/types/status";

const LINK = "font-semibold text-brand-text underline";
const ORIGINS = {
  gap: "Suggested from a gap",
  returned_evidence: "From returned evidence",
  deadline: "From a deadline",
  manual: "Added by you",
};

function Board({
  actions,
  entries,
  addFor,
}: {
  actions: LegalAction[];
  entries: ChecklistEntry[];
  addFor?: string;
}) {
  const [priority, setPriority] = useState(ALL);
  // "new" opens an empty form; an action opens it for editing.
  const [editing, setEditing] = useState<LegalAction | "new" | null>(
    addFor ? "new" : null,
  );
  const [removing, setRemoving] = useState<LegalAction | null>(null);
  const change = useActionChange();
  const toast = useToast();
  const { reviewOn } = useReviewSetting();
  const deadlines = useDeadlines();
  const evidence = useEvidenceList();
  const today = todayIso();
  const run = (next: ActionChange, done: string) =>
    change.mutate(next, {
      onSuccess: () => {
        toast(done);
        setEditing(null);
      },
      onError: (error) => toast(error.message),
    });

  const shown = actions
    .filter((a) => priority === ALL || a.priority === priority)
    .sort(byUrgency);
  const suggested = evidence.data
    ? suggestions(entries, actions, evidence.data, reviewOn)
    : [];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterChips
          label="Priority"
          options={[ALL, ...PRIORITIES]}
          value={priority}
          onChange={setPriority}
        />
        <Button onClick={() => setEditing("new")}>Add action</Button>
      </div>

      {suggested.length > 0 && (
        <Card title="Suggested actions">
          <ul className="space-y-3">
            {suggested.map((s) => (
              <li
                key={s.key}
                className="flex flex-wrap items-center justify-between gap-2 text-sm"
              >
                <span>
                  <span className="font-semibold">{s.details.title}</span>
                  <span className="block text-xs text-muted">{s.reason}</span>
                </span>
                <Button
                  variant="secondary"
                  disabled={change.isPending}
                  aria-label={`Add to plan: ${s.details.title}`}
                  onClick={() =>
                    run(
                      {
                        type: "create",
                        details: s.details,
                        source: {
                          origin: s.origin,
                          evidenceId: s.evidenceId,
                        },
                      },
                      "Added to your plan",
                    )
                  }
                >
                  Add to plan
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-2 2xl:grid-cols-4">
        {ACTION_STATUSES.map((status) => {
          const column = shown.filter((a) => a.status === status);
          return (
            <section
              key={status}
              aria-label={status}
              className="space-y-3 rounded-xl bg-surface p-3"
            >
              <h3 className="text-sm font-bold text-heading">
                {status} ({column.length})
              </h3>
              {column.length === 0 && (
                <p className="text-sm text-muted">Nothing here.</p>
              )}
              {column.map((action) => {
                const entry = entries.find(
                  (e) => e.requirement.id === action.requirementId,
                );
                const reasons = urgency(
                  action,
                  deadlines.data ?? [],
                  evidence.data ?? [],
                  today,
                );
                return (
                  <article
                    key={action.id}
                    className="space-y-2 rounded-xl border border-line-soft bg-white p-3 text-sm"
                  >
                    <h4 className="font-bold break-words text-heading">
                      {action.title}
                    </h4>
                    <div className="flex flex-wrap items-center gap-2">
                      <PriorityTag priority={action.priority} />
                      <span className="text-xs text-muted">
                        {action.dueDate
                          ? `Due ${action.dueDate}`
                          : "No due date"}
                      </span>
                    </div>
                    {reasons.length > 0 && (
                      <p className="text-danger">
                        <strong>Why this is urgent: </strong>
                        {reasons.join(" ")}
                      </p>
                    )}
                    {action.description && (
                      <p className="break-words">{action.description}</p>
                    )}
                    {action.notes && (
                      <p className="break-words text-muted">
                        Notes: {action.notes}
                      </p>
                    )}
                    <p className="text-xs text-muted">
                      {ORIGINS[action.origin]}
                    </p>
                    <p className="flex flex-wrap gap-3">
                      {entry && (
                        <Link
                          href={`/legal/checklist/${entry.requirement.id}`}
                          className={LINK}
                        >
                          Requirement
                        </Link>
                      )}
                      {action.evidenceId && (
                        <Link
                          href={`/legal/evidence/${action.evidenceId}`}
                          className={LINK}
                        >
                          Evidence
                        </Link>
                      )}
                      {deadlines.data?.some(
                        (d) => d.requirementId === action.requirementId,
                      ) &&
                        action.requirementId && (
                          <Link href="/legal/deadlines" className={LINK}>
                            Deadline
                          </Link>
                        )}
                    </p>
                    <Select
                      label="Status"
                      value={action.status}
                      disabled={change.isPending}
                      options={ACTION_STATUSES.map((s) => ({
                        value: s,
                        label: s,
                      }))}
                      onChange={(event) =>
                        run(
                          {
                            type: "status",
                            id: action.id,
                            status: event.target.value as ActionStatus,
                          },
                          "Status updated",
                        )
                      }
                    />
                    <div className="flex flex-wrap gap-2">
                      <ReminderButton
                        targetType="action"
                        targetId={action.id}
                        title={action.title}
                      />
                      <Button
                        variant="secondary"
                        aria-label={`Edit ${action.title}`}
                        onClick={() => setEditing(action)}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="danger"
                        aria-label={`Delete ${action.title}`}
                        onClick={() => setRemoving(action)}
                      >
                        Delete
                      </Button>
                    </div>
                  </article>
                );
              })}
            </section>
          );
        })}
      </div>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "Add action" : "Edit action"}
      >
        {editing !== null && (
          <ActionForm
            action={editing === "new" ? undefined : editing}
            requirementId={
              entries.some((e) => e.requirement.id === addFor)
                ? addFor
                : undefined
            }
            entries={entries}
            pending={change.isPending}
            onSave={(details) =>
              run(
                editing === "new"
                  ? { type: "create", details }
                  : { type: "update", id: editing.id, details },
                "Action saved",
              )
            }
          />
        )}
      </Modal>
      {removing && (
        <ConfirmDialog
          open
          onClose={() => setRemoving(null)}
          title="Delete this action?"
          message={`"${removing.title}" is removed for good. It does not change the requirement.`}
          confirmLabel="Delete"
          onConfirm={() =>
            run({ type: "delete", id: removing.id }, "Action deleted")
          }
        />
      )}
    </>
  );
}

export function ActionPlan({ addFor }: { addFor?: string }) {
  const actions = useActions();
  const checklist = useChecklist();
  return (
    <>
      <PageHeader
        title="Action plan"
        description="What to do next. Finishing an action does not complete a requirement."
        actions={
          <>
            <DemoRibbon />
            <Link
              href="/legal/action-plan/export"
              className="inline-flex min-h-10 items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold text-brand-text hover:bg-tint"
            >
              Export PDF
            </Link>
          </>
        }
      />
      <Disclaimer />
      <QueryState query={actions}>
        {(rows) => (
          <QueryState query={checklist}>
            {(entries) => (
              <Board actions={rows} entries={entries} addFor={addFor} />
            )}
          </QueryState>
        )}
      </QueryState>
    </>
  );
}
