import { plainReason } from "@/legal/features/checklist/summary";
import Link from "next/link";
import { StatusBadge } from "@/legal/components/legal/badges";
import { Badge } from "@/legal/components/ui/Badge";
import { DemoRibbon } from "@/legal/components/legal/DemoRibbon";
import type { ChecklistEntry } from "@/legal/types/requirement";

export function RequirementCard({ entry }: { entry: ChecklistEntry }) {
  const { item, requirement } = entry;
  const unknown = item.applicability === "unknown";
  return (
    <li className="card-surface card-lift p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Link
          href={`/legal/checklist/${requirement.id}`}
          className="font-semibold text-heading underline-offset-2 hover:underline"
        >
          {requirement.stepOrder !== null && `Step ${requirement.stepOrder}: `}
          {requirement.title}
        </Link>
        <div className="flex gap-2">
          {requirement.isDemo && <DemoRibbon />}
          {/* A status would suggest it applies, so none is shown while unknown. */}
          {!unknown && <StatusBadge status={item.status} />}
          {item.guidanceUpdated && (
            <Badge tone="warning">Guidance updated</Badge>
          )}
        </div>
      </div>
      <p className="mt-1 text-sm text-muted">
        {unknown ? plainReason(item.reasonText) : requirement.explanation}
      </p>
    </li>
  );
}
