"use client";

import Link from "next/link";
import { useState } from "react";
import { DemoRibbon } from "@/legal/components/legal/DemoRibbon";
import { DataTable, type Column } from "@/legal/components/ui/DataTable";
import { FilterChips, SearchInput } from "@/legal/components/ui/fields";
import { PageHeader } from "@/legal/components/ui/layout";
import { QueryState } from "@/legal/components/ui/QueryState";
import { EmptyState } from "@/legal/components/ui/states";
import { useChecklist } from "@/legal/features/checklist/queries";
import { ALL } from "@/legal/features/checklist/summary";
import { useEvidenceList } from "@/legal/features/evidence/queries";
import { latestVersion } from "@/legal/features/evidence/rules";
import type { Evidence } from "@/legal/types/evidence";

function Rows({ rows }: { rows: Evidence[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(ALL);
  const checklist = useChecklist();
  const requirement = (row: Evidence) =>
    checklist.data?.find((e) => e.item.id === row.checklistItemId)?.requirement
      .title ?? "–";

  const needle = query.trim().toLocaleLowerCase();
  const shown = rows.filter(
    (row) =>
      (category === ALL || row.category === category) &&
      `${row.title} ${row.referenceNo} ${requirement(row)}`
        .toLocaleLowerCase()
        .includes(needle),
  );
  const columns: Column<Evidence>[] = [
    {
      header: "Title",
      sortValue: (row) => row.title,
      render: (row) => (
        <Link
          href={`/legal/evidence/${row.id}`}
          className="font-semibold text-brand-text underline"
        >
          {row.title}
        </Link>
      ),
    },
    { header: "Requirement", sortValue: requirement, render: requirement },
    { header: "Category", render: (row) => row.category },
    {
      header: "File",
      render: (row) => (
        <span className="break-all">
          {latestVersion(row).fileName} (v{latestVersion(row).versionNo})
        </span>
      ),
    },
    {
      header: "Updated",
      sortValue: (row) => row.updatedAt,
      render: (row) => row.updatedAt.slice(0, 10),
    },
  ];

  return (
    <>
      <div className="max-w-sm">
        <SearchInput
          label="Search evidence"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <FilterChips
        label="Category"
        options={[ALL, ...new Set(rows.map((row) => row.category))]}
        value={category}
        onChange={setCategory}
      />
      {shown.length === 0 ? (
        <EmptyState
          title="Nothing matches"
          message="Try a different search or filter."
        />
      ) : (
        <DataTable
          caption="Evidence"
          columns={columns}
          rows={shown}
          rowKey={(row) => row.id}
        />
      )}
    </>
  );
}

export function EvidenceList() {
  const evidence = useEvidenceList();
  return (
    <>
      <PageHeader
        title="Evidence"
        description="Files that show how you meet your requirements. Only your business can see them."
        actions={
          <>
            <DemoRibbon />
            <Link
              href="/legal/evidence/new"
              className="inline-flex min-h-10 items-center rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover"
            >
              Add evidence
            </Link>
          </>
        }
      />
      <QueryState query={evidence}>
        {(rows) =>
          rows.length === 0 ? (
            <EmptyState
              title="No evidence yet"
              message="Add a file for a requirement that needs one."
            />
          ) : (
            <Rows rows={rows} />
          )
        }
      </QueryState>
    </>
  );
}
