"use client";

import Link from "next/link";
import { StatusBadge } from "@/components/legal/badges";
import { DemoRibbon } from "@/components/legal/DemoRibbon";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/layout";
import { QueryState } from "@/components/ui/QueryState";
import { EmptyState } from "@/components/ui/states";
import { useReviewSetting } from "@/context/review-setting";
import { LINK } from "@/features/curator/parts";
import { useEvidenceQueue } from "@/features/review/queries";

export function ReviewOff() {
  return (
    <EmptyState
      title="Evidence review is switched off"
      message="Owners confirm requirements themselves until it is approved."
    />
  );
}

function Queue() {
  const queue = useEvidenceQueue();
  return (
    <QueryState query={queue}>
      {(rows) =>
        rows.length === 0 ? (
          <EmptyState
            title="Nothing to review"
            message="Evidence appears after an owner submits it."
          />
        ) : (
          <ul className="space-y-3">
            {rows.map((row) => (
              <li key={row.evidence.id}>
                <Card>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div className="break-words">
                      {row.own ? (
                        <p className="text-muted">
                          {row.evidence.title} · You submitted this
                        </p>
                      ) : (
                        <Link
                          href={`/legal/review/evidence/${row.evidence.id}`}
                          className={LINK}
                        >
                          {row.evidence.title}
                        </Link>
                      )}
                      <p className="text-muted">
                        {row.businessName} · {row.requirementTitle}
                      </p>
                    </div>
                    <StatusBadge status={row.evidence.status} />
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )
      }
    </QueryState>
  );
}

export function EvidenceQueue() {
  const { reviewOn } = useReviewSetting();
  return (
    <>
      <PageHeader
        title="Evidence review"
        description="Only submitted evidence appears. Opening one is logged."
        actions={<DemoRibbon />}
      />
      {reviewOn ? <Queue /> : <ReviewOff />}
    </>
  );
}
