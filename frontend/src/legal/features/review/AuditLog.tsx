"use client";

import { useState } from "react";
import { DemoRibbon } from "@/legal/components/legal/DemoRibbon";
import { DataTable } from "@/legal/components/ui/DataTable";
import { Select } from "@/legal/components/ui/fields";
import { PageHeader } from "@/legal/components/ui/layout";
import { QueryState } from "@/legal/components/ui/QueryState";
import { EmptyState } from "@/legal/components/ui/states";
import { useAudit } from "@/legal/features/review/queries";
import { ROLE_LABELS } from "@/legal/types/auth";
import type { AuditEntry } from "@/legal/types/review";

const ALL = "All";
const RECORDS: Record<AuditEntry["entityType"], string> = {
  source_version: "Source version",
  template: "Template",
  evidence: "Evidence",
  requirement: "Requirement",
  action: "Action",
};

// A real account's id is long and says nothing, so its start is enough to tell two apart.
const person = ({ actorId, actorName }: AuditEntry) =>
  actorName ??
  (/^[0-9a-f]{8}-/.test(actorId) ? `Account ${actorId.slice(0, 8)}` : actorId);

function Log({ rows }: { rows: AuditEntry[] }) {
  const [actor, setActor] = useState(ALL);
  const [record, setRecord] = useState(ALL);
  const [action, setAction] = useState(ALL);
  const options = (values: string[], name: (value: string) => string) => [
    { value: ALL, label: ALL },
    ...[...new Set(values)].map((value) => ({ value, label: name(value) })),
  ];
  const shown = rows.filter(
    (r) =>
      (actor === ALL || r.actorId === actor) &&
      (record === ALL || r.entityType === record) &&
      (action === ALL || r.action === action),
  );
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <Select
          label="Person"
          value={actor}
          options={options(
            rows.map((r) => r.actorId),
            (id) => person(rows.find((r) => r.actorId === id)!),
          )}
          onChange={(event) => setActor(event.target.value)}
        />
        <Select
          label="Record"
          value={record}
          options={options(
            rows.map((r) => r.entityType),
            (v) => RECORDS[v as AuditEntry["entityType"]],
          )}
          onChange={(event) => setRecord(event.target.value)}
        />
        <Select
          label="Action"
          value={action}
          options={options(
            rows.map((r) => r.action),
            String,
          )}
          onChange={(event) => setAction(event.target.value)}
        />
      </div>
      {shown.length === 0 ? (
        <EmptyState title="No entries" message="Nothing matches." />
      ) : (
        <DataTable
          caption="Audit log"
          rows={shown}
          rowKey={(row) => row.id}
          columns={[
            {
              header: "When",
              render: (r) => new Date(r.createdAt).toLocaleString("en-GB"),
            },
            {
              header: "Who",
              render: (r) => `${person(r)} (${ROLE_LABELS[r.role]})`,
            },
            { header: "Action", render: (r) => r.action },
            {
              header: "Record",
              render: (r) => `${RECORDS[r.entityType]}: ${r.label}`,
            },
          ]}
        />
      )}
    </>
  );
}

export function AuditLog() {
  const audit = useAudit();
  return (
    <>
      <PageHeader
        title="Audit log"
        description="Read only. Newest first."
        actions={<DemoRibbon />}
      />
      <QueryState query={audit}>{(rows) => <Log rows={rows} />}</QueryState>
    </>
  );
}
