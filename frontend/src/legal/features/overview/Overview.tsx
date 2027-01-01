"use client";

import Link from "next/link";
import { DeadlineChip } from "@/legal/components/legal/badges";
import { DemoRibbon } from "@/legal/components/legal/DemoRibbon";
import { Disclaimer } from "@/legal/components/legal/Disclaimer";
import { Card, StatCard } from "@/legal/components/ui/Card";
import { ProgressBar } from "@/legal/components/ui/Progress";
import { QueryState } from "@/legal/components/ui/QueryState";
import { firstName, loadUser } from "@/lib/onboarding/user";
import { useBusiness } from "@/legal/context/BusinessContext";
import { useActions } from "@/legal/features/action-plan/queries";
import { useChecklist } from "@/legal/features/checklist/queries";
import { categories, progress } from "@/legal/features/checklist/summary";
import { useDeadlines } from "@/legal/features/deadlines/queries";
import {
  deadlineState,
  needingAttention,
} from "@/legal/features/deadlines/state";
import { useSources } from "@/legal/features/knowledge/queries";
import { FirstSteps } from "@/legal/features/overview/FirstSteps";
import { daysBetween, todayIso } from "@/legal/lib/dates";
import { greetingFor } from "@/legal/lib/greeting";

const LINK = "font-semibold text-brand-text underline";
const Nothing = ({ text }: { text: string }) => (
  <p className="text-sm text-muted">{text}</p>
);

export function Overview() {
  const { business } = useBusiness();
  const name = firstName(loadUser());
  const checklist = useChecklist();
  const deadlines = useDeadlines();
  const actions = useActions();
  const sources = useSources();
  const today = todayIso();
  const total = checklist.data && progress(checklist.data);
  const overdueActions = actions.data?.filter(
    (a) =>
      a.dueDate &&
      a.dueDate < today &&
      !["Completed", "Cancelled"].includes(a.status),
  );
  const soon = deadlines.data?.filter((d) =>
    ["Due today", "Upcoming"].includes(deadlineState(d, today)),
  );
  // A dash means "not loaded", so a failed request never shows as zero.
  const show = (value: number | undefined) =>
    value === undefined ? "–" : String(value);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted">
            {new Date().toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
          <h2 className="text-3xl font-bold text-brand">
            {greetingFor(new Date().getHours())}
            {name && `, ${name}`}
          </h2>
          <p className="text-sm text-muted">
            Legal overview for {business.name}
          </p>
        </div>
        <DemoRibbon />
      </div>
      <Disclaimer />
      <FirstSteps />
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Requirements done"
          value={total ? `${total.done} of ${total.applicable}` : "–"}
        />
        <StatCard label="Outstanding" value={show(total?.outstanding)} />
        <StatCard label="Deadlines in 30 days" value={show(soon?.length)} />
        <StatCard
          label="Overdue actions"
          value={show(overdueActions?.length)}
        />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Progress by category">
          <QueryState query={checklist}>
            {(entries) => {
              const rows = categories(entries)
                .map((name) => ({
                  name,
                  ...progress(
                    entries.filter((e) => e.requirement.category === name),
                  ),
                }))
                .filter((row) => row.applicable > 0);
              return rows.length === 0 ? (
                <Nothing text="No requirements yet." />
              ) : (
                <div className="space-y-3">
                  {rows.map((row) => (
                    <ProgressBar
                      key={row.name}
                      label={row.name}
                      value={row.percent}
                    />
                  ))}
                  <Link href="/legal/checklist" className={`${LINK} text-sm`}>
                    Open checklist
                  </Link>
                </div>
              );
            }}
          </QueryState>
        </Card>
        <Card title="Deadlines needing attention">
          <QueryState query={deadlines}>
            {(all) => {
              const rows = needingAttention(all, today);
              return rows.length === 0 ? (
                <Nothing text="Nothing due in the next 30 days." />
              ) : (
                <ul className="divide-y divide-row text-sm">
                  {rows.map((d) => (
                    <li
                      key={d.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-3"
                    >
                      <Link href="/legal/deadlines" className={LINK}>
                        {d.title}
                      </Link>
                      <DeadlineChip daysLeft={daysBetween(today, d.dueDate)} />
                    </li>
                  ))}
                </ul>
              );
            }}
          </QueryState>
        </Card>
        <Card title="Recently updated guidance">
          <QueryState query={sources}>
            {(all) => {
              const rows = [...all]
                .sort((a, b) =>
                  b.version.effectiveFrom.localeCompare(
                    a.version.effectiveFrom,
                  ),
                )
                .slice(0, 3);
              return rows.length === 0 ? (
                <Nothing text="No published guidance yet." />
              ) : (
                <ul className="divide-y divide-row text-sm">
                  {rows.map(({ source, version }) => (
                    <li key={source.id} className="py-3">
                      <Link
                        href={`/legal/knowledge/${source.id}`}
                        className={LINK}
                      >
                        {source.title}
                      </Link>
                      <span className="block text-xs text-muted">
                        Version {version.versionNo}, in force from{" "}
                        {version.effectiveFrom}
                      </span>
                    </li>
                  ))}
                </ul>
              );
            }}
          </QueryState>
        </Card>
      </div>
      <Card title="Document templates">
        <p className="text-sm">
          Blank forms for your type of business.{" "}
          <Link href="/legal/templates" className={LINK}>
            Open templates
          </Link>
        </p>
      </Card>
      <Card title="Ask the assistant">
        <p className="text-sm">
          Questions about these requirements?{" "}
          <Link href="/legal/assistant" className={LINK}>
            Open the legal assistant
          </Link>
        </p>
      </Card>
    </>
  );
}
