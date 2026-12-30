"use client";

import Link from "next/link";
import { useState } from "react";
import { DemoRibbon } from "@/legal/components/legal/DemoRibbon";
import { Disclaimer } from "@/legal/components/legal/Disclaimer";
import { Button } from "@/legal/components/ui/Button";
import { Card } from "@/legal/components/ui/Card";
import { Checkbox } from "@/legal/components/ui/fields";
import { PageHeader } from "@/legal/components/ui/layout";
import { QueryState } from "@/legal/components/ui/QueryState";
import { useBusiness } from "@/legal/context/BusinessContext";
import { byUrgency, isOpen } from "@/legal/features/action-plan/plan";
import { useActions } from "@/legal/features/action-plan/queries";
import { useDeadlines } from "@/legal/features/deadlines/queries";
import { todayIso } from "@/legal/lib/dates";
import type { LegalAction } from "@/legal/types/action";

const SECTIONS = {
  open: "Open actions",
  completed: "Completed actions",
  cancelled: "Cancelled actions",
  deadlines: "Deadlines",
  notes: "Descriptions and notes",
};
type Section = keyof typeof SECTIONS;

function ActionList({
  title,
  rows,
  details,
}: {
  title: string;
  rows: LegalAction[];
  details: boolean;
}) {
  return (
    <section>
      <h3 className="font-bold text-heading">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm">None.</p>
      ) : (
        <ul className="list-disc pl-5 text-sm">
          {rows.map((a) => (
            <li key={a.id} className="break-inside-avoid break-words">
              <strong>{a.title}</strong>: {a.status}, {a.priority} priority,{" "}
              {a.dueDate ? `due ${a.dueDate}` : "no due date"}
              {details && a.description && <div>{a.description}</div>}
              {details && a.notes && <div>Notes: {a.notes}</div>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ExportPreview() {
  const { business } = useBusiness();
  const actions = useActions();
  const deadlines = useDeadlines();
  const [chosen, setChosen] = useState<Record<Section, boolean>>({
    open: true,
    completed: false,
    cancelled: false,
    deadlines: true,
    notes: true,
  });
  const nothing =
    !chosen.open && !chosen.completed && !chosen.cancelled && !chosen.deadlines;

  return (
    <>
      <div className="space-y-4 print:hidden">
        <p className="text-sm">
          <Link
            href="/legal/action-plan"
            className="font-semibold text-brand-text underline"
          >
            Back to action plan
          </Link>
        </p>
        <PageHeader
          title="Export action plan"
          description='Choose what to include. In the print window, pick "Save as PDF" to download.'
        />
        <Card title="Sections to include">
          {(Object.keys(SECTIONS) as Section[]).map((key) => (
            <Checkbox
              key={key}
              label={SECTIONS[key]}
              checked={chosen[key]}
              onChange={(event) =>
                setChosen({ ...chosen, [key]: event.target.checked })
              }
            />
          ))}
        </Card>
        <Button
          disabled={nothing || !actions.data || !deadlines.data}
          onClick={() => window.print()}
        >
          Download PDF / Print
        </Button>
        {nothing && (
          <p className="text-sm text-danger">Choose at least one list.</p>
        )}
      </div>
      <QueryState query={actions}>
        {(rows) => {
          const sorted = [...rows].sort(byUrgency);
          const list = (key: Section, items: LegalAction[]) =>
            chosen[key] && (
              <ActionList
                title={SECTIONS[key]}
                rows={items}
                details={chosen.notes}
              />
            );
          return (
            <article
              aria-label="Preview"
              className="card-surface space-y-4 p-6 print:border-0 print:p-0 print:shadow-none"
            >
              <header className="space-y-2">
                <h2 className="text-xl font-bold text-heading">
                  Legal action plan: {business.name}
                </h2>
                <p className="text-sm">Prepared {todayIso()}</p>
                <DemoRibbon />
              </header>
              <Disclaimer />
              {list("open", sorted.filter(isOpen))}
              {list(
                "completed",
                sorted.filter((a) => a.status === "Completed"),
              )}
              {list(
                "cancelled",
                sorted.filter((a) => a.status === "Cancelled"),
              )}
              {chosen.deadlines && (
                <section>
                  <h3 className="font-bold text-heading">Deadlines</h3>
                  <QueryState query={deadlines}>
                    {(all) => (
                      <ul className="list-disc pl-5 text-sm">
                        {all
                          .filter((d) => !d.done)
                          .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
                          .map((d) => (
                            <li key={d.id}>
                              {d.dueDate}: {d.title} ({d.type}
                              {d.citation && `, ${d.citation.label}`})
                            </li>
                          ))}
                      </ul>
                    )}
                  </QueryState>
                </section>
              )}
            </article>
          );
        }}
      </QueryState>
    </>
  );
}
