"use client";

import Link from "next/link";
import { useState } from "react";
import { SourceStatusBadge } from "@/components/legal/badges";
import { DemoRibbon } from "@/components/legal/DemoRibbon";
import { DataTable } from "@/components/ui/DataTable";
import { SearchInput } from "@/components/ui/fields";
import { PageHeader } from "@/components/ui/layout";
import { QueryState } from "@/components/ui/QueryState";
import { EmptyState } from "@/components/ui/states";
import { BUTTON_LINK, LINK } from "@/features/curator/parts";
import { useCuratorSources } from "@/features/curator/queries";
import { isOpenVersion } from "@/features/curator/rules";
import type { CuratorSource } from "@/types/curator";

const live = (row: CuratorSource) =>
  row.versions.find((v) => v.status === "Published");

export function SourcesList() {
  const sources = useCuratorSources();
  const [query, setQuery] = useState("");
  return (
    <>
      <PageHeader
        title="Legal sources"
        actions={
          <>
            <DemoRibbon />
            <Link href="/legal/curator/sources/new" className={BUTTON_LINK}>
              New source
            </Link>
          </>
        }
      />
      <div className="max-w-sm">
        <SearchInput
          label="Search sources"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <QueryState query={sources}>
        {(rows) => {
          const shown = rows.filter(({ source }) =>
            `${source.title} ${source.officialRef} ${source.authority}`
              .toLocaleLowerCase()
              .includes(query.trim().toLocaleLowerCase()),
          );
          return shown.length === 0 ? (
            <EmptyState title="No sources" message="Nothing matches." />
          ) : (
            <DataTable
              caption="Legal sources"
              rows={shown}
              rowKey={(row) => row.source.id}
              columns={[
                {
                  header: "Title",
                  sortValue: (row) => row.source.title,
                  render: (row) => (
                    <Link
                      href={`/legal/curator/sources/${row.source.id}`}
                      className={LINK}
                    >
                      {row.source.title}
                    </Link>
                  ),
                },
                { header: "Type", render: (row) => row.source.type },
                { header: "Authority", render: (row) => row.source.authority },
                {
                  header: "Live version",
                  render: (row) => live(row)?.versionNo ?? "None",
                },
                {
                  header: "Draft status",
                  render: (row) => {
                    const open = row.versions.find(isOpenVersion);
                    return open ? (
                      <SourceStatusBadge status={open.status} />
                    ) : (
                      "–"
                    );
                  },
                },
                {
                  header: "Last reviewed",
                  sortValue: (row) => row.source.lastReviewedAt ?? "",
                  render: (row) => row.source.lastReviewedAt ?? "Never",
                },
              ]}
            />
          );
        }}
      </QueryState>
    </>
  );
}
