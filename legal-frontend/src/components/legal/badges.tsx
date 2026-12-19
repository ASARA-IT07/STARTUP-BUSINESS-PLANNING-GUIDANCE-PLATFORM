import { Badge, type Tone } from "@/components/ui/Badge";
import type { Priority, SourceVersionStatus, Status } from "@/types/status";

// One colour map for every status set.
const STATUS_TONES: Record<Status, Tone> = {
  "Not started": "neutral",
  "Not applicable": "neutral",
  "To do": "neutral",
  Cancelled: "neutral",
  Draft: "neutral",
  Replaced: "neutral",
  Superseded: "neutral",
  Archived: "neutral",
  "In progress": "info",
  Submitted: "info",
  "Under review": "info",
  "In review": "info",
  "Evidence required": "warning",
  "Needs attention": "danger",
  Returned: "danger",
  Completed: "success",
  Accepted: "success",
  Approved: "success",
  Published: "success",
};

export function StatusBadge({ status }: { status: Status }) {
  return <Badge tone={STATUS_TONES[status]}>{status}</Badge>;
}

export function SourceStatusBadge({ status }: { status: SourceVersionStatus }) {
  return <StatusBadge status={status} />;
}

export function PriorityTag({ priority }: { priority: Priority }) {
  const tone: Tone =
    priority === "High"
      ? "danger"
      : priority === "Medium"
        ? "warning"
        : "neutral";
  return <Badge tone={tone}>{priority} priority</Badge>;
}

// daysLeft is calculated by the caller; a deadline's state is never stored.
export function DeadlineChip({ daysLeft }: { daysLeft: number }) {
  if (daysLeft < 0) return <Badge tone="danger">Overdue</Badge>;
  if (daysLeft === 0) return <Badge tone="warning">Due today</Badge>;
  return (
    <Badge tone={daysLeft <= 30 ? "warning" : "neutral"}>
      Due in {daysLeft} {daysLeft === 1 ? "day" : "days"}
    </Badge>
  );
}
