"use client";

import Link from "next/link";
import { DemoRibbon } from "@/components/legal/DemoRibbon";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/layout";
import { QueryState } from "@/components/ui/QueryState";
import { EmptyState } from "@/components/ui/states";
import { LINK } from "@/features/curator/parts";
import { useCuratorAction, useReports } from "@/features/curator/queries";
import { citationPath } from "@/features/knowledge/reading";
import { services } from "@/services";

export function Reports() {
  const reports = useReports();
  const action = useCuratorAction();
  return (
    <>
      <PageHeader
        title="Answer reports"
        description="Problems owners reported. The business is not shown."
        actions={<DemoRibbon />}
      />
      <QueryState query={reports}>
        {(rows) =>
          rows.length === 0 ? (
            <EmptyState
              title="No reports"
              message="Reports appear when an owner flags an answer."
            />
          ) : (
            <ul className="space-y-3">
              {rows.map((r) => (
                <li key={r.id}>
                  <Card>
                    <div className="space-y-2 text-sm break-words">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-bold text-heading">
                          {r.issueType}
                        </h3>
                        <Badge
                          tone={r.status === "open" ? "warning" : "success"}
                        >
                          {r.status === "open" ? "Open" : "Resolved"}
                        </Badge>
                      </div>
                      <p>{r.comment}</p>
                      <p>
                        <strong>Question:</strong> {r.question}
                      </p>
                      <p className="whitespace-pre-line">
                        <strong>Answer:</strong> {r.answer || "No legal text."}
                      </p>
                      {r.citations.map((c) => (
                        <p key={c.provisionId}>
                          <Link href={citationPath(c)} className={LINK}>
                            {c.label}
                          </Link>
                        </p>
                      ))}
                      {r.status === "open" && (
                        <Button
                          variant="secondary"
                          disabled={action.pending}
                          onClick={() =>
                            action.run(
                              () => services.curator.resolveReport(r.id),
                              "Marked resolved",
                            )
                          }
                        >
                          Mark resolved
                        </Button>
                      )}
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
    </>
  );
}
