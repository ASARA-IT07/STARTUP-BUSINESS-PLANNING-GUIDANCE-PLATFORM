"use client";

import Link from "next/link";
import { useState } from "react";
import { DemoRibbon } from "@/legal/components/legal/DemoRibbon";
import { Disclaimer } from "@/legal/components/legal/Disclaimer";
import { Badge } from "@/legal/components/ui/Badge";
import { Card } from "@/legal/components/ui/Card";
import { KeyValueList } from "@/legal/components/ui/data";
import { Select } from "@/legal/components/ui/fields";
import { PageHeader } from "@/legal/components/ui/layout";
import { QueryState } from "@/legal/components/ui/QueryState";
import { EmptyState } from "@/legal/components/ui/states";
import { useSource } from "@/legal/features/knowledge/queries";
import {
  provisionName,
  provisionPath,
} from "@/legal/features/knowledge/reading";
import { NotFoundError } from "@/legal/services/errors";

const LINK = "font-semibold text-brand-text underline";

export function SourceView({ sourceId }: { sourceId: string }) {
  const [versionId, setVersionId] = useState<string>();
  const query = useSource(sourceId, versionId);
  return (
    <>
      <p className="text-sm">
        <Link href="/legal/knowledge" className={LINK}>
          Knowledge base
        </Link>
      </p>
      {query.error instanceof NotFoundError ? (
        <EmptyState
          title="Source not found"
          message="It does not exist or has not been published."
        />
      ) : (
        <QueryState query={query}>
          {({ source, version, versions, provisions, state }) => (
            <>
              <PageHeader
                title={source.title}
                actions={
                  <>
                    {source.isDemo && <DemoRibbon />}
                    <Badge tone={state === "Current" ? "success" : "warning"}>
                      {state}
                    </Badge>
                  </>
                }
              />
              <Disclaimer />
              {state === "Amended" && (
                <p role="alert" className="text-sm font-semibold text-danger">
                  Amended: this is an older version. Choose the newest one for
                  the current text.
                </p>
              )}
              <div className="max-w-sm">
                <Select
                  label="Version"
                  value={version.id}
                  onChange={(event) => setVersionId(event.target.value)}
                  options={versions.map((v) => ({
                    value: v.id,
                    label: `Version ${v.versionNo}, in force from ${v.effectiveFrom}`,
                  }))}
                />
              </div>
              <Card title="Details">
                <KeyValueList
                  items={[
                    { label: "Type", value: source.type },
                    { label: "Authority", value: source.authority },
                    { label: "Reference", value: source.officialRef },
                    { label: "Category", value: source.category },
                  ]}
                />
              </Card>
              <Card title="Contents">
                <ul className="space-y-2 text-sm">
                  {provisions.map((p) =>
                    p.kind === "part" ? (
                      <li key={p.id} className="font-bold text-heading">
                        {provisionName(p)}
                      </li>
                    ) : (
                      <li key={p.id} className={p.parentId ? "pl-4" : ""}>
                        <Link
                          href={provisionPath(source.id, p.id)}
                          className={LINK}
                        >
                          {provisionName(p)}
                        </Link>
                      </li>
                    ),
                  )}
                </ul>
              </Card>
            </>
          )}
        </QueryState>
      )}
    </>
  );
}
