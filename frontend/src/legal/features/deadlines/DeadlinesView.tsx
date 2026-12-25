"use client";

import Link from "next/link";
import { useState } from "react";
import { CitationChip } from "@/legal/components/legal/CitationChip";
import { DemoRibbon } from "@/legal/components/legal/DemoRibbon";
import { Disclaimer } from "@/legal/components/legal/Disclaimer";
import { Badge, type Tone } from "@/legal/components/ui/Badge";
import { Button } from "@/legal/components/ui/Button";
import { FilterChips, Select } from "@/legal/components/ui/fields";
import { PageHeader, SplitPane } from "@/legal/components/ui/layout";
import { ConfirmDialog, Modal } from "@/legal/components/ui/overlays";
import { QueryState } from "@/legal/components/ui/QueryState";
import { EmptyState } from "@/legal/components/ui/states";
import { useToast } from "@/legal/components/ui/Toast";
import { useActions } from "@/legal/features/action-plan/queries";
import { useChecklist } from "@/legal/features/checklist/queries";
import { ALL, isApplicable } from "@/legal/features/checklist/summary";
import { Calendar } from "@/legal/features/deadlines/Calendar";
import { DeadlineForm } from "@/legal/features/deadlines/DeadlineForm";
import {
  useDeadlineChange,
  useDeadlines,
  type DeadlineChange,
} from "@/legal/features/deadlines/queries";
import { ReminderButton } from "@/legal/features/deadlines/ReminderButton";
import { RemindersPanel } from "@/legal/features/deadlines/RemindersPanel";
import {
  deadlineState,
  type DeadlineState,
} from "@/legal/features/deadlines/state";
import { todayIso } from "@/legal/lib/dates";
import type { LegalAction } from "@/legal/types/action";
import type { Deadline, Reminder } from "@/legal/types/deadline";
import type { ChecklistEntry } from "@/legal/types/requirement";

const LINK = "font-semibold text-brand-text underline";
const GENERAL = "General";
const TONES: Record<DeadlineState, Tone> = {
  Overdue: "danger",
  "Due today": "warning",
  Upcoming: "warning",
  Later: "neutral",
  Done: "success",
};

function View({
  deadlines,
  entries,
  actions,
}: {
  deadlines: Deadline[];
  entries: ChecklistEntry[];
  actions: LegalAction[];
}) {
  const [view, setView] = useState("List");
  const [type, setType] = useState(ALL);
  const [state, setState] = useState(ALL);
  const [category, setCategory] = useState(ALL);
  // "new" opens an empty form; a deadline opens it for editing.
  const [editing, setEditing] = useState<Deadline | "new" | null>(null);
  const [removing, setRemoving] = useState<Deadline | null>(null);
  const change = useDeadlineChange();
  const toast = useToast();
  const today = todayIso();

  const requirementOf = (id: string | null) =>
    entries.find((e) => e.requirement.id === id)?.requirement;
  const categoryOf = (d: Deadline) =>
    requirementOf(d.requirementId)?.category ?? GENERAL;
  const run = (next: DeadlineChange, done: string) =>
    change.mutate(next, {
      onSuccess: () => {
        toast(done);
        setEditing(null);
      },
      onError: (error) => toast(error.message),
    });
  const reminderTitle = ({ targetType, targetId }: Reminder) => {
    const found =
      targetType === "deadline"
        ? deadlines.find((d) => d.id === targetId)?.title
        : targetType === "action"
          ? actions.find((a) => a.id === targetId)?.title
          : requirementOf(targetId)?.title;
    return found ?? "–";
  };

  const shown = deadlines
    .filter(
      (d) =>
        (type === ALL || d.type === type.toLowerCase()) &&
        (state === ALL || deadlineState(d, today) === state) &&
        (category === ALL || categoryOf(d) === category),
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const item = (d: Deadline) => {
    const current = deadlineState(d, today);
    const requirement = requirementOf(d.requirementId);
    const own = d.type === "internal" && !d.evidenceId;
    return (
      <li key={d.id} className="card-surface space-y-2 p-5 text-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 className="font-bold break-words text-heading">{d.title}</h3>
          <Badge tone={TONES[current]}>{current}</Badge>
        </div>
        <p>
          Due {d.dueDate} · {d.type === "statutory" ? "Statutory" : "Internal"}{" "}
          · {categoryOf(d)}
        </p>
        {d.citation && (
          <p className="flex flex-wrap items-center gap-2">
            <CitationChip citation={d.citation} />
            <span className="text-xs text-muted">
              Set by law. It cannot be edited, and shows Done when the
              requirement is completed.
            </span>
          </p>
        )}
        <p className="flex flex-wrap gap-3">
          {requirement && (
            <Link href={`/legal/checklist/${requirement.id}`} className={LINK}>
              Requirement
            </Link>
          )}
          {d.actionId && (
            <Link href="/legal/action-plan" className={LINK}>
              Action
            </Link>
          )}
          {d.evidenceId && (
            <Link href={`/legal/evidence/${d.evidenceId}`} className={LINK}>
              Evidence (expiry date)
            </Link>
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          {current !== "Done" && (
            <ReminderButton
              targetType="deadline"
              targetId={d.id}
              title={d.title}
            />
          )}
          {own && (
            <>
              <Button
                variant="secondary"
                aria-label={`${d.done ? "Mark not done" : "Mark done"}: ${d.title}`}
                disabled={change.isPending}
                onClick={() =>
                  run(
                    { type: "done", id: d.id, done: !d.done },
                    "Deadline updated",
                  )
                }
              >
                {d.done ? "Mark not done" : "Mark done"}
              </Button>
              <Button
                variant="secondary"
                aria-label={`Edit ${d.title}`}
                onClick={() => setEditing(d)}
              >
                Edit
              </Button>
              <Button
                variant="danger"
                aria-label={`Delete ${d.title}`}
                onClick={() => setRemoving(d)}
              >
                Delete
              </Button>
            </>
          )}
        </div>
      </li>
    );
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterChips
          label="View"
          options={["List", "Calendar"]}
          value={view}
          onChange={setView}
        />
        <Button onClick={() => setEditing("new")}>Add deadline</Button>
      </div>
      <FilterChips
        label="Type"
        options={[ALL, "Statutory", "Internal"]}
        value={type}
        onChange={setType}
      />
      <FilterChips
        label="State"
        options={[ALL, ...Object.keys(TONES)]}
        value={state}
        onChange={setState}
      />
      <div className="max-w-xs">
        <Select
          label="Category"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          options={[ALL, ...new Set(deadlines.map(categoryOf))].map((c) => ({
            value: c,
            label: c,
          }))}
        />
      </div>
      <SplitPane
        main={
          view === "Calendar" ? (
            <Calendar deadlines={shown} today={today} renderItem={item} />
          ) : shown.length === 0 ? (
            <EmptyState
              title="No deadlines"
              message="Nothing matches. Change a filter or add a deadline."
            />
          ) : (
            <ul className="space-y-3">{shown.map(item)}</ul>
          )
        }
        side={<RemindersPanel title={reminderTitle} today={today} />}
      />
      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "Add deadline" : "Edit deadline"}
      >
        {editing !== null && (
          <DeadlineForm
            deadline={editing === "new" ? undefined : editing}
            requirements={entries.filter(isApplicable).map((e) => ({
              value: e.requirement.id,
              label: e.requirement.title,
            }))}
            actions={actions.map((a) => ({ value: a.id, label: a.title }))}
            pending={change.isPending}
            onSave={(details) =>
              run(
                editing === "new"
                  ? { type: "create", details }
                  : { type: "update", id: editing.id, details },
                "Deadline saved",
              )
            }
          />
        )}
      </Modal>
      {removing && (
        <ConfirmDialog
          open
          onClose={() => setRemoving(null)}
          title="Delete this deadline?"
          message={`"${removing.title}" and its reminders are removed.`}
          confirmLabel="Delete"
          onConfirm={() =>
            run({ type: "delete", id: removing.id }, "Deadline deleted")
          }
        />
      )}
    </>
  );
}

export function DeadlinesView() {
  const deadlines = useDeadlines();
  const checklist = useChecklist();
  const actions = useActions();
  return (
    <>
      <PageHeader
        title="Deadlines"
        description="What is due, and when."
        actions={<DemoRibbon />}
      />
      <Disclaimer />
      <QueryState query={deadlines}>
        {(rows) => (
          <QueryState query={checklist}>
            {(entries) => (
              <QueryState query={actions}>
                {(all) => (
                  <View deadlines={rows} entries={entries} actions={all} />
                )}
              </QueryState>
            )}
          </QueryState>
        )}
      </QueryState>
    </>
  );
}
