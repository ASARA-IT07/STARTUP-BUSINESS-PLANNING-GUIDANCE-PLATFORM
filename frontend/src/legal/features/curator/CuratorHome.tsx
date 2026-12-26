"use client";

import Link from "next/link";
import { DemoRibbon } from "@/legal/components/legal/DemoRibbon";
import { Card, StatCard } from "@/legal/components/ui/Card";
import { PageHeader } from "@/legal/components/ui/layout";
import { QueryState } from "@/legal/components/ui/QueryState";
import { LINK, versionPath } from "@/legal/features/curator/parts";
import {
  useCuratorSources,
  useReports,
} from "@/legal/features/curator/queries";
import { daysBetween, todayIso } from "@/legal/lib/dates";
import type { CuratorSource } from "@/legal/types/curator";
import type { SourceVersionStatus } from "@/legal/types/status";

function VersionList({
  title,
  sources,
  statuses,
}: {
  title: string;
  sources: CuratorSource[];
  statuses: SourceVersionStatus[];
}) {
  const rows = sources.flatMap(({ source, versions }) =>
    versions
      .filter((v) => statuses.includes(v.status))
      .map((version) => ({ source, version })),
  );
  return (
    <Card title={title}>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">Nothing here.</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {rows.map(({ source, version }) => (
            <li key={version.id}>
              <Link href={versionPath(source.id, version.id)} className={LINK}>
                {source.title}, version {version.versionNo}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function CuratorHome() {
  const sources = useCuratorSources();
  const reports = useReports();
  const today = todayIso();
  return (
    <>
      <PageHeader
        title="Curator home"
        description="Draft legal content and send it for review."
        actions={<DemoRibbon />}
      />
      <div className="max-w-xs">
        <StatCard
          label="Open answer reports"
          value={
            reports.data
              ? String(reports.data.filter((r) => r.status === "open").length)
              : "–"
          }
        />
      </div>
      <p className="text-sm">
        <Link href="/legal/curator/reports" className={LINK}>
          Read reports
        </Link>
      </p>
      <QueryState query={sources}>
        {(rows) => {
          const stale = rows.filter(
            ({ source, versions }) =>
              versions.some((v) => v.status === "Published") &&
              (!source.lastReviewedAt ||
                daysBetween(source.lastReviewedAt, today) > 365),
          );
          return (
            <div className="grid gap-4 lg:grid-cols-2">
              <VersionList
                title="My drafts"
                sources={rows}
                statuses={["Draft"]}
              />
              <VersionList
                title="Returned to me"
                sources={rows}
                statuses={["Returned"]}
              />
              <VersionList
                title="Awaiting review"
                sources={rows}
                statuses={["Submitted", "In review", "Approved"]}
              />
              <Card title="Not reviewed in 12 months">
                {stale.length === 0 ? (
                  <p className="text-sm text-muted">Nothing here.</p>
                ) : (
                  <ul className="space-y-2 text-sm">
                    {stale.map(({ source }) => (
                      <li key={source.id}>
                        <Link
                          href={`/legal/curator/sources/${source.id}`}
                          className={LINK}
                        >
                          {source.title}
                        </Link>
                        <span className="block text-xs text-muted">
                          Last reviewed {source.lastReviewedAt ?? "never"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          );
        }}
      </QueryState>
    </>
  );
}
