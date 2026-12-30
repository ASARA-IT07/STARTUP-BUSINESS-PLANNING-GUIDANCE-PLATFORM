"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SourceStatusBadge } from "@/legal/components/legal/badges";
import { DemoRibbon } from "@/legal/components/legal/DemoRibbon";
import { Button } from "@/legal/components/ui/Button";
import { Card } from "@/legal/components/ui/Card";
import { KeyValueList, Timeline } from "@/legal/components/ui/data";
import { FilterChips } from "@/legal/components/ui/fields";
import { PageHeader } from "@/legal/components/ui/layout";
import { QueryState } from "@/legal/components/ui/QueryState";
import { EmptyState } from "@/legal/components/ui/states";
import {
  Back,
  BUTTON_LINK,
  LINK,
  RequirementList,
  versionPath,
} from "@/legal/features/curator/parts";
import {
  useCuratorAction,
  useCuratorSource,
} from "@/legal/features/curator/queries";
import { canEdit, isOpenVersion } from "@/legal/features/curator/rules";
import { SourceFields } from "@/legal/features/curator/SourceForm";
import { provisionName } from "@/legal/features/knowledge/reading";
import { SearchPending } from "@/legal/components/legal/SearchPending";
import { services } from "@/legal/services";
import { NotFoundError } from "@/legal/services/errors";
import type { CuratorSourceDetail } from "@/legal/types/curator";

const TABS = ["Details", "Structure", "Requirements", "Versions", "History"];

function Workspace({ detail }: { detail: CuratorSourceDetail }) {
  const { source, versions, provisions, requirements } = detail;
  const [tab, setTab] = useState(TABS[0]);
  const action = useCuratorAction();
  const router = useRouter();
  const latest = versions[0];
  const published = versions.some((v) => v.publishedAt);
  const canAmend =
    versions.some((v) => v.status === "Published") &&
    !versions.some(isOpenVersion);

  return (
    <>
      <PageHeader
        title={source.title}
        actions={
          <>
            <DemoRibbon />
            <SourceStatusBadge status={latest.status} />
          </>
        }
      />
      <SearchPending version={latest} />
      <FilterChips
        label="Sections of this source"
        options={TABS}
        value={tab}
        onChange={setTab}
      />

      {tab === "Details" && (
        <Card title="Details">
          {!published && canEdit(latest.status) ? (
            <SourceFields
              source={source}
              pending={action.pending}
              onSave={(values) =>
                action.run(
                  () => services.curator.updateSource(source.id, values),
                  "Details saved",
                )
              }
            />
          ) : (
            <>
              <p className="mb-3 text-sm text-muted">
                {published
                  ? "Published details cannot be changed."
                  : "Locked while the version is under review."}
              </p>
              <KeyValueList
                items={[
                  { label: "Type", value: source.type },
                  { label: "Authority", value: source.authority },
                  { label: "Reference", value: source.officialRef },
                  { label: "Category", value: source.category },
                  { label: "Effective date", value: source.effectiveDate },
                  { label: "Official file", value: source.fileName ?? "–" },
                ]}
              />
            </>
          )}
        </Card>
      )}

      {tab === "Structure" && (
        <Card title={`Structure of version ${latest.versionNo}`}>
          <ul className="space-y-1 text-sm">
            {provisions
              .filter((p) => p.versionId === latest.id)
              .map((p) => (
                <li
                  key={p.id}
                  className={p.parentId ? "pl-4" : "font-semibold"}
                >
                  {provisionName(p)}
                </li>
              ))}
          </ul>
          <p className="mt-3">
            <Link
              href={versionPath(source.id, latest.id)}
              className={BUTTON_LINK}
            >
              {canEdit(latest.status) ? "Edit structure" : "Open version"}
            </Link>
          </p>
        </Card>
      )}

      {tab === "Requirements" && (
        <RequirementList
          sourceId={source.id}
          version={latest}
          requirements={requirements}
        />
      )}

      {tab === "Versions" && (
        <Card title="Versions">
          <ul className="space-y-2 text-sm">
            {versions.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-2">
                <Link href={versionPath(source.id, v.id)} className={LINK}>
                  Version {v.versionNo}
                </Link>
                <SourceStatusBadge status={v.status} />
              </li>
            ))}
          </ul>
          {canAmend && (
            <div className="mt-3 space-y-1">
              <Button
                disabled={action.pending}
                onClick={() =>
                  action.run(
                    () => services.curator.newVersion(source.id),
                    "New version started",
                    (id) => router.push(versionPath(source.id, id)),
                  )
                }
              >
                New version
              </Button>
              <p className="text-xs text-muted">
                The published version stays live until the new one is published.
              </p>
            </div>
          )}
        </Card>
      )}

      {tab === "History" && (
        <Card title="History">
          <Timeline
            items={versions.flatMap((v) =>
              [...v.history].reverse().map((h) => ({
                id: h.id,
                title: `Version ${v.versionNo}: ${h.text}`,
                detail: h.at.slice(0, 10),
              })),
            )}
          />
        </Card>
      )}
    </>
  );
}

export function SourceWorkspace({ sourceId }: { sourceId: string }) {
  const query = useCuratorSource(sourceId);
  return (
    <>
      <Back href="/legal/curator/sources" label="Back to sources" />
      {query.error instanceof NotFoundError ? (
        <EmptyState title="Source not found" message="It does not exist." />
      ) : (
        <QueryState query={query}>
          {(detail) => <Workspace detail={detail} />}
        </QueryState>
      )}
    </>
  );
}
