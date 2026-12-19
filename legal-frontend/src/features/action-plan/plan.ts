import { z } from "zod";
import { isApplicable } from "@/features/checklist/summary";
import { daysBetween } from "@/lib/dates";
import type { ActionDetails, LegalAction } from "@/types/action";
import type { Deadline } from "@/types/deadline";
import type { Evidence } from "@/types/evidence";
import type { ChecklistEntry } from "@/types/requirement";
import type { ActionStatus, Priority } from "@/types/status";

export const ACTION_STATUSES: ActionStatus[] = [
  "To do",
  "In progress",
  "Completed",
  "Cancelled",
];
export const PRIORITIES: Priority[] = ["High", "Medium", "Low"];

export const actionSchema = z
  .object({
    title: z.string().trim().min(1, "Enter a title.").max(120),
    description: z.string().max(500),
    priority: z.enum(["High", "Medium", "Low"]),
    startDate: z.string(),
    dueDate: z.string(),
    requirementId: z.string(),
    notes: z.string().max(500),
  })
  .refine((v) => !v.startDate || !v.dueDate || v.dueDate >= v.startDate, {
    path: ["dueDate"],
    message: "Due date cannot be before the start date.",
  });

export type ActionForm = z.infer<typeof actionSchema>;

export const isOpen = ({ status }: LegalAction) =>
  status === "To do" || status === "In progress";

const plural = (days: number) => `${days} ${days === 1 ? "day" : "days"}`;

// Why an open action should be done soon. Only facts already on record.
export function urgency(
  action: LegalAction,
  deadlines: Deadline[],
  evidence: Evidence[],
  today: string,
): string[] {
  if (!isOpen(action)) return [];
  const reasons: string[] = [];
  if (action.dueDate) {
    const days = daysBetween(today, action.dueDate);
    if (days < 0) reasons.push(`Overdue by ${plural(-days)}.`);
    else if (days === 0) reasons.push("Due today.");
    else if (days <= 14) reasons.push(`Due in ${plural(days)}.`);
  }
  for (const deadline of deadlines) {
    if (
      deadline.type !== "statutory" ||
      deadline.done ||
      deadline.requirementId !== action.requirementId
    )
      continue;
    const days = daysBetween(today, deadline.dueDate);
    if (days < 0)
      reasons.push(`Its statutory deadline passed on ${deadline.dueDate}.`);
    else if (days <= 30)
      reasons.push(`Its statutory deadline is ${deadline.dueDate}.`);
  }
  if (
    evidence.some((e) => e.id === action.evidenceId && e.status === "Returned")
  )
    reasons.push("Its evidence was returned.");
  return reasons;
}

export interface Suggestion {
  key: string;
  reason: string;
  origin: LegalAction["origin"];
  evidenceId: string | null;
  details: ActionDetails;
}

// Gaps with no action yet. A cancelled action means the owner said no.
export function suggestions(
  entries: ChecklistEntry[],
  actions: LegalAction[],
  evidence: Evidence[],
  reviewOn: boolean,
): Suggestion[] {
  const covered = new Set(
    actions.filter((a) => a.status !== "Completed").map((a) => a.requirementId),
  );
  return entries
    .filter(
      (e) =>
        isApplicable(e) &&
        e.item.status !== "Completed" &&
        e.item.status !== "Under review" &&
        !covered.has(e.requirement.id),
    )
    .map(({ item, requirement }) => {
      const returned = reviewOn
        ? evidence.find(
            (e) => e.checklistItemId === item.id && e.status === "Returned",
          )
        : undefined;
      return {
        key: item.id,
        reason: returned
          ? "Its evidence was returned."
          : "This requirement is not completed.",
        origin: returned ? "returned_evidence" : "gap",
        evidenceId: returned?.id ?? null,
        details: {
          title: `${returned ? "Correct evidence for" : "Complete"}: ${requirement.title}`,
          description: "",
          priority: returned ? "High" : "Medium",
          startDate: null,
          dueDate: null,
          requirementId: requirement.id,
          notes: "",
        },
      };
    });
}

const RANK: Record<Priority, number> = { High: 0, Medium: 1, Low: 2 };

// Highest priority first, then the earliest due date; undated last.
export const byUrgency = (a: LegalAction, b: LegalAction) =>
  RANK[a.priority] - RANK[b.priority] ||
  (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999");
