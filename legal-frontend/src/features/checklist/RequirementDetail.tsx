"use client";

import Link from "next/link";
import { useState } from "react";
import {
  DeadlineChip,
  PriorityTag,
  StatusBadge,
} from "@/components/legal/badges";
import { CitationChip } from "@/components/legal/CitationChip";
import { DemoRibbon } from "@/components/legal/DemoRibbon";
import { Disclaimer } from "@/components/legal/Disclaimer";
import { RoleGate } from "@/components/legal/RoleGate";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Timeline } from "@/components/ui/data";
import { PageHeader, SplitPane } from "@/components/ui/layout";
import { ConfirmDialog } from "@/components/ui/overlays";
import { QueryState } from "@/components/ui/QueryState";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/Toast";
import { useReviewSetting } from "@/context/review-setting";
import { useActions } from "@/features/action-plan/queries";
import { useCompletion, useRequirement } from "@/features/checklist/queries";
import { isApplicable, needsEvidence } from "@/features/checklist/summary";
import { useDeadlines } from "@/features/deadlines/queries";
import { ReminderButton } from "@/features/deadlines/ReminderButton";
import { useEvidenceList } from "@/features/evidence/queries";
import { uncovered } from "@/features/evidence/rules";
import { useSources, useTemplates } from "@/features/knowledge/queries";
import { TemplateList } from "@/features/knowledge/TemplateList";
import { daysBetween, todayIso } from "@/lib/dates";
import { NotFoundError } from "@/services/errors";
import type { ChecklistEntry } from "@/types/requirement";

const LINK = "font-semibold text-brand-text underline";

function Completion({ entry }: { entry: ChecklistEntry }) {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const completion = useCompletion(entry.requirement.id);
  const done = entry.item.status === "Completed";
  const { reviewOn } = useReviewSetting();
  const evidence = useEvidenceList();
  const noFile =
    uncovered(
      entry.requirement.evidenceRules,
      (evidence.data ?? []).filter((r) => r.checklistItemId === entry.item.id),
      () => true,
    ).length > 0;

  if (entry.item.applicability === "unknown") {
    return <p className="text-sm">{entry.item.reasonText}</p>;
  }
  if (!isApplicable(entry))
    return <p className="text-sm">This does not apply to you.</p>;
  if (reviewOn && needsEvidence(entry)) {
    return (
      <p className="text-sm">
        This is completed when its evidence is accepted.
      </p>
    );
  }

  return (
    <RoleGate allow={["OWNER"]}>
      <Button
        variant={done ? "secondary" : "primary"}
        disabled={completion.isPending}
        onClick={() => setOpen(true)}
      >
        {done ? "Reopen" : "Confirm complete"}
      </Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title={done ? "Reopen this requirement?" : "Confirm this is complete?"}
        message={
          done
            ? "It will count as outstanding again."
            : `You are confirming this yourself. No reviewer checks it.${noFile ? " Some required evidence has no file yet." : ""}`
        }
        confirmLabel={done ? "Reopen" : "Confirm"}
        onConfirm={() =>
          completion.mutate(!done, {
            onSuccess: () => toast(done ? "Reopened" : "Marked as completed"),
            onError: (error) => toast(error.message),
          })
        }
      />
    </RoleGate>
  );
}

function Detail({ entry }: { entry: ChecklistEntry }) {
  const { item, requirement } = entry;
  const unknown = item.applicability === "unknown";
  const sources = useSources();
  const templates = useTemplates();
  const evidence = useEvidenceList();
  const deadlines = useDeadlines();
  const actions = useActions();
  const { reviewOn } = useReviewSetting();
  const today = todayIso();

  return (
    <>
      <PageHeader
        title={requirement.title}
        description={requirement.category}
        actions={
          <>
            {requirement.isDemo && <DemoRibbon />}
            {!unknown && <StatusBadge status={item.status} />}
            {item.guidanceUpdated && (
              <Badge tone="warning">Guidance updated</Badge>
            )}
          </>
        }
      />
      <Disclaimer />
      {requirement.status !== "Published" && (
        <p className="text-sm font-semibold text-danger">
          This requirement is no longer on your checklist.
        </p>
      )}
      <SplitPane
        main={
          <div className="space-y-4">
            <Card title="What this means">
              <p className="text-sm">{requirement.explanation}</p>
              <h3 className="mt-3 text-sm font-bold text-heading">
                {unknown ? "Applicability unknown" : "Why it applies or not"}
              </h3>
              <p className="text-sm">{item.reasonText}</p>
              <div className="mt-3 space-y-2">
                {requirement.citations.map((citation) => {
                  const found = sources.data?.find(
                    (s) => s.source.id === citation.sourceId,
                  );
                  return (
                    <p
                      key={citation.provisionId}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <CitationChip citation={citation} />
                      {found && (
                        <span className="text-xs text-muted">
                          Version {found.version.versionNo}, in force from{" "}
                          {found.version.effectiveFrom}
                        </span>
                      )}
                    </p>
                  );
                })}
              </div>
            </Card>
            <Card title="Evidence">
              {requirement.evidenceRules.length === 0 ? (
                <p className="text-sm">No evidence is needed.</p>
              ) : (
                <>
                  <ul className="list-disc pl-5 text-sm">
                    {requirement.evidenceRules.map((rule) => (
                      <li key={rule.id}>
                        {rule.description} (
                        {rule.required ? "required" : "optional"})
                      </li>
                    ))}
                  </ul>
                  <h3 className="my-2 text-sm font-bold text-heading">
                    Your uploads
                  </h3>
                  <QueryState query={evidence}>
                    {(records) => {
                      const mine = records.filter(
                        (r) => r.checklistItemId === item.id,
                      );
                      return mine.length === 0 ? (
                        <p className="text-sm">Nothing uploaded yet.</p>
                      ) : (
                        <ul className="space-y-1 text-sm">
                          {mine.map((record) => (
                            <li
                              key={record.id}
                              className="flex flex-wrap items-center gap-2"
                            >
                              <Link
                                href={`/legal/evidence/${record.id}`}
                                className={LINK}
                              >
                                {record.title}
                              </Link>
                              <span className="text-xs text-muted">
                                {requirement.evidenceRules.find(
                                  (rule) => rule.id === record.ruleId,
                                )?.description ?? "No longer asked for"}
                              </span>
                              {reviewOn && (
                                <StatusBadge status={record.status} />
                              )}
                            </li>
                          ))}
                        </ul>
                      );
                    }}
                  </QueryState>
                  {isApplicable(entry) && (
                    <p className="mt-2 text-sm">
                      <Link
                        href={`/legal/evidence/new?requirement=${requirement.id}`}
                        className={LINK}
                      >
                        Add evidence
                      </Link>
                    </p>
                  )}
                </>
              )}
            </Card>
            {templates.data?.some((t) =>
              t.requirementIds.includes(requirement.id),
            ) && (
              <Card title="Templates">
                <TemplateList
                  templates={templates.data.filter((t) =>
                    t.requirementIds.includes(requirement.id),
                  )}
                />
                <p className="mt-3 text-sm">
                  <Link href="/legal/templates" className={LINK}>
                    All templates
                  </Link>
                </p>
              </Card>
            )}
            <Card title="History">
              <Timeline
                items={item.history.map((h) => ({
                  id: h.id,
                  title: h.text,
                  detail: h.at.slice(0, 10),
                }))}
              />
            </Card>
          </div>
        }
        side={
          <div className="space-y-4">
            <Card title="Completion">
              <Completion entry={entry} />
            </Card>
            <Card title="Deadline">
              <QueryState query={deadlines}>
                {(all) => {
                  const mine = all.filter(
                    (d) => d.requirementId === requirement.id,
                  );
                  return mine.length === 0 ? (
                    <p className="text-sm">No deadline recorded.</p>
                  ) : (
                    mine.map((deadline) => (
                      <div key={deadline.id} className="space-y-1 text-sm">
                        <p>
                          {deadline.dueDate} ({deadline.type})
                        </p>
                        {!deadline.done && (
                          <DeadlineChip
                            daysLeft={daysBetween(today, deadline.dueDate)}
                          />
                        )}
                        {deadline.citation && (
                          <CitationChip citation={deadline.citation} />
                        )}
                      </div>
                    ))
                  );
                }}
              </QueryState>
            </Card>
            {isApplicable(entry) && (
              <RoleGate allow={["OWNER"]} fallback={null}>
                <ReminderButton
                  targetType="requirement"
                  targetId={requirement.id}
                  title={requirement.title}
                />
              </RoleGate>
            )}
            <Card title="Related actions">
              <QueryState query={actions}>
                {(all) => {
                  const mine = all.filter(
                    (a) => a.requirementId === requirement.id,
                  );
                  return mine.length === 0 ? (
                    <p className="text-sm">No actions yet.</p>
                  ) : (
                    <ul className="space-y-2 text-sm">
                      {mine.map((action) => (
                        <li key={action.id}>
                          <Link href="/legal/action-plan" className={LINK}>
                            {action.title}
                          </Link>{" "}
                          <PriorityTag priority={action.priority} />
                        </li>
                      ))}
                    </ul>
                  );
                }}
              </QueryState>
            </Card>
            {isApplicable(entry) && (
              <p className="text-sm">
                <Link
                  href={`/legal/action-plan?requirement=${requirement.id}`}
                  className={LINK}
                >
                  Add an action
                </Link>
              </p>
            )}
            <p className="text-sm">
              <Link
                href={`/legal/assistant?requirement=${requirement.id}`}
                className={LINK}
              >
                Ask about this
              </Link>
            </p>
          </div>
        }
      />
    </>
  );
}

export function RequirementDetail({
  requirementId,
}: {
  requirementId: string;
}) {
  const query = useRequirement(requirementId);
  return (
    <>
      <p className="text-sm">
        <Link href="/legal/checklist" className={LINK}>
          Back to checklist
        </Link>
      </p>
      {query.error instanceof NotFoundError ? (
        <EmptyState
          title="Requirement not found"
          message="It is not on this business's checklist."
        />
      ) : (
        <QueryState query={query}>
          {(entry) => <Detail entry={entry} />}
        </QueryState>
      )}
    </>
  );
}
