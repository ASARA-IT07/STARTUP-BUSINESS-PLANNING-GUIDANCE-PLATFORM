import Link from "next/link";
import { StatusBadge } from "@/components/legal/badges";
import { Badge } from "@/components/ui/Badge";
import { DemoRibbon } from "@/components/legal/DemoRibbon";
import type { ChecklistEntry } from "@/types/requirement";

export function RequirementCard({ entry }: { entry: ChecklistEntry }) {
  const { item, requirement } = entry;
  const unknown = item.applicability === "unknown";
  return (
    <li className="rounded-xl border border-line-soft bg-white p-4 shadow-sm">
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
        {unknown ? item.reasonText : requirement.explanation}
      </p>
    </li>
  );
}
