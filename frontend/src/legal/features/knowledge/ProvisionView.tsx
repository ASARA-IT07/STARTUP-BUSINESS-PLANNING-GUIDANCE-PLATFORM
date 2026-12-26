"use client";

import Link from "next/link";
import { DemoRibbon } from "@/legal/components/legal/DemoRibbon";
import { Disclaimer } from "@/legal/components/legal/Disclaimer";
import { Badge } from "@/legal/components/ui/Badge";
import { Card } from "@/legal/components/ui/Card";
import { PageHeader, SplitPane } from "@/legal/components/ui/layout";
import { QueryState } from "@/legal/components/ui/QueryState";
import { EmptyState } from "@/legal/components/ui/states";
import { useChecklist } from "@/legal/features/checklist/queries";
import { useProvision } from "@/legal/features/knowledge/queries";
import {
  neighbours,
  provisionName,
  provisionPath,
} from "@/legal/features/knowledge/reading";
import { NotFoundError } from "@/legal/services/errors";
import type { ProvisionDetail } from "@/legal/types/source";

const LINK = "font-semibold text-brand-text underline";

function Reader({ detail }: { detail: ProvisionDetail }) {
  const { source, version, provisions, provision, state } = detail;
  const checklist = useChecklist();
  const { previous, next } = neighbours(provisions, provision.id);
  // Sections under the same part.
  const related = provisions.filter(
    (p) =>
      p.id !== provision.id &&
      p.kind === "section" &&
      p.parentId === provision.parentId,
  );

  return (
    <>
      <PageHeader
        title={provisionName(provision)}
        description={`${source.title} · Version ${version.versionNo}, in force from ${version.effectiveFrom}`}
        actions={
          <>
            {provision.isDemo && <DemoRibbon />}
            <Badge tone={state === "Current" ? "success" : "warning"}>
              {state}
            </Badge>
          </>
        }
      />
      <Disclaimer />
      <SplitPane
        main={
          <div className="space-y-4">
            <Card>
              <p className="text-sm leading-7 break-words">{provision.text}</p>
            </Card>
            <nav
              aria-label="Provisions"
              className="flex flex-wrap justify-between gap-3 text-sm"
            >
              {previous ? (
                <Link
                  href={provisionPath(source.id, previous.id)}
                  className={LINK}
                >
                  Previous: {provisionName(previous)}
                </Link>
              ) : (
                <span />
              )}
              {next && (
                <Link href={provisionPath(source.id, next.id)} className={LINK}>
                  Next: {provisionName(next)}
                </Link>
              )}
            </nav>
          </div>
        }
        side={
          <div className="space-y-4">
            <Card title="Related provisions">
              {related.length === 0 ? (
                <p className="text-sm text-muted">None.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {related.map((p) => (
                    <li key={p.id}>
                      <Link
                        href={provisionPath(source.id, p.id)}
                        className={LINK}
                      >
                        {provisionName(p)}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title="Requirements that cite this">
              <QueryState query={checklist}>
                {(entries) => {
                  const citing = entries.filter((e) =>
                    e.requirement.citations.some(
                      (c) => c.provisionId === provision.id,
                    ),
                  );
                  return citing.length === 0 ? (
                    <p className="text-sm text-muted">
                      None on your checklist.
                    </p>
                  ) : (
                    <ul className="space-y-2 text-sm">
                      {citing.map(({ requirement }) => (
                        <li key={requirement.id}>
                          <Link
                            href={`/legal/checklist/${requirement.id}`}
                            className={LINK}
                          >
                            {requirement.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  );
                }}
              </QueryState>
            </Card>
          </div>
        }
      />
    </>
  );
}

export function ProvisionView({
  sourceId,
  provisionId,
}: {
  sourceId: string;
  provisionId: string;
}) {
  const query = useProvision(sourceId, provisionId);
  return (
    <>
      <p className="text-sm">
        <Link href={`/legal/knowledge/${sourceId}`} className={LINK}>
          Back to contents
        </Link>
      </p>
      {query.error instanceof NotFoundError ? (
        <EmptyState
          title="Provision not found"
          message="It does not exist or has not been published."
        />
      ) : (
        <QueryState query={query}>
          {(detail) => <Reader detail={detail} />}
        </QueryState>
      )}
    </>
  );
}
