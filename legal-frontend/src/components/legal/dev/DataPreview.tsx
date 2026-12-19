"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { DemoRibbon } from "@/components/legal/DemoRibbon";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/layout";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from "@/components/ui/states";
import { useBusiness } from "@/context/BusinessContext";
import { useActions } from "@/features/action-plan/queries";
import { useConversations } from "@/features/assistant/queries";
import { useChecklist } from "@/features/checklist/queries";
import { useDeadlines, useReminders } from "@/features/deadlines/queries";
import { useEvidenceList } from "@/features/evidence/queries";
import { useSources, useTemplates } from "@/features/knowledge/queries";

function Section<T>({
  title,
  query,
  line,
}: {
  title: string;
  query: UseQueryResult<T[]>;
  line: (row: T) => string;
}) {
  const { data, error, refetch } = query;
  return (
    <Card title={data ? `${title} (${data.length})` : title}>
      {error ? (
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      ) : !data ? (
        <LoadingSkeleton rows={1} />
      ) : data.length === 0 ? (
        <EmptyState title="Nothing here" message="No records." />
      ) : (
        <ul className="list-disc pl-5 text-sm">
          {data.map((row, index) => (
            <li key={index}>{line(row)}</li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function DataPreview() {
  const { business } = useBusiness();
  const checklist = useChecklist();
  const evidence = useEvidenceList();
  const actions = useActions();
  const deadlines = useDeadlines();
  const reminders = useReminders();
  const conversations = useConversations();
  const sources = useSources();
  const templates = useTemplates();

  return (
    <>
      <PageHeader
        title="Demo data"
        description={`What the services return for ${business.name}.`}
        actions={<DemoRibbon />}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Section
          title="Checklist"
          query={checklist}
          line={(e) => `${e.requirement.title}: ${e.item.status}`}
        />
        <Section
          title="Evidence"
          query={evidence}
          line={(e) => `${e.title}: ${e.status}`}
        />
        <Section
          title="Actions"
          query={actions}
          line={(a) => `${a.title}: due ${a.dueDate}`}
        />
        <Section
          title="Deadlines"
          query={deadlines}
          line={(d) => `${d.title} (${d.type}): ${d.dueDate}`}
        />
        <Section
          title="Reminders"
          query={reminders}
          line={(r) => `Remind on ${r.remindAt}`}
        />
        <Section
          title="Conversations"
          query={conversations}
          line={(c) => c.title}
        />
        <Section
          title="Published sources"
          query={sources}
          line={(s) => `${s.source.title}, version ${s.version.versionNo}`}
        />
        <Section title="Templates" query={templates} line={(t) => t.title} />
      </div>
    </>
  );
}
