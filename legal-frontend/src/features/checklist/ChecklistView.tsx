"use client";

import { useState } from "react";
import { DemoRibbon } from "@/components/legal/DemoRibbon";
import { Disclaimer } from "@/components/legal/Disclaimer";
import { RequirementCard } from "@/components/legal/RequirementCard";
import { Button } from "@/components/ui/Button";
import { FilterChips, SearchInput, Select } from "@/components/ui/fields";
import { PageHeader } from "@/components/ui/layout";
import { ProgressBar } from "@/components/ui/Progress";
import { QueryState } from "@/components/ui/QueryState";
import { EmptyState } from "@/components/ui/states";
import { useBusiness } from "@/context/BusinessContext";
import { useChecklist } from "@/features/checklist/queries";
import {
  ALL,
  categories,
  filterEntries,
  groupEntries,
  progress,
} from "@/features/checklist/summary";
import { todayIso } from "@/lib/dates";
import type { ChecklistEntry } from "@/types/requirement";

function List({
  title,
  entries,
}: {
  title: string;
  entries: ChecklistEntry[];
}) {
  return (
    <section aria-label={title} className="space-y-2">
      <h3 className="text-lg font-bold text-heading">{title}</h3>
      <ul className="space-y-2">
        {entries.map((entry) => (
          <RequirementCard key={entry.item.id} entry={entry} />
        ))}
      </ul>
    </section>
  );
}

function Checklist({ entries }: { entries: ChecklistEntry[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  if (entries.length === 0) {
    return (
      <EmptyState
        title="No requirements yet"
        message="Published requirements that match this business will appear here."
      />
    );
  }

  const total = progress(entries);
  const { unknown, groups } = groupEntries(
    filterEntries(entries, { query, category, status }),
  );
  const statuses = [ALL, ...new Set(entries.map((e) => e.item.status))];

  return (
    <>
      <ProgressBar
        value={total.percent}
        label={`${total.done} of ${total.applicable} applicable requirements completed`}
      />
      <div className="space-y-3 print:hidden">
        <FilterChips
          label="Category"
          options={[ALL, ...categories(entries)]}
          value={category}
          onChange={setCategory}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <SearchInput
            label="Search requirements"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <Select
            label="Status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            options={statuses.map((value) => ({
              value,
              label: value === ALL ? "All statuses" : value,
            }))}
          />
        </div>
      </div>
      {groups.length === 0 && unknown.length === 0 && (
        <EmptyState
          title="No matches"
          message="Try a different search or filter."
        />
      )}
      {groups.map((group) => (
        <List
          key={group.category}
          title={group.category}
          entries={group.entries}
        />
      ))}
      {unknown.length > 0 && (
        <List title="Applicability unknown" entries={unknown} />
      )}
    </>
  );
}

export function ChecklistView() {
  const { business } = useBusiness();
  const query = useChecklist();
  return (
    <>
      <PageHeader
        title="Compliance checklist"
        description={`${business.name}, ${todayIso()}`}
        actions={
          <>
            <DemoRibbon />
            <Button
              variant="secondary"
              className="print:hidden"
              onClick={() => window.print()}
            >
              Print / Save as PDF
            </Button>
          </>
        }
      />
      <Disclaimer />
      <QueryState query={query}>
        {(entries) => <Checklist entries={entries} />}
      </QueryState>
    </>
  );
}
