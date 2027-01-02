"use client";

import Link from "next/link";
import { DemoRibbon } from "@/legal/components/legal/DemoRibbon";
import { Disclaimer } from "@/legal/components/legal/Disclaimer";
import { Card } from "@/legal/components/ui/Card";
import { PageHeader } from "@/legal/components/ui/layout";
import { QueryState } from "@/legal/components/ui/QueryState";
import { EmptyState } from "@/legal/components/ui/states";
import { useBusiness } from "@/legal/context/BusinessContext";
import { useTemplates } from "@/legal/features/knowledge/queries";
import { TemplateList } from "@/legal/features/knowledge/TemplateList";

export function TemplatesView() {
  const { business } = useBusiness();
  const templates = useTemplates();
  return (
    <>
      <p className="text-sm">
        <Link
          href="/legal/knowledge"
          className="font-semibold text-brand-text underline"
        >
          Knowledge base
        </Link>
      </p>
      <PageHeader
        title="Document templates"
        description={
          business.type
            ? `Approved templates for ${business.type} businesses.`
            : "Approved templates for your kind of business."
        }
        actions={<DemoRibbon />}
      />
      <Disclaimer />
      <QueryState query={templates}>
        {(rows) =>
          rows.length === 0 ? (
            <EmptyState
              title="No templates yet"
              message={
                business.type
                  ? "None are approved for this type of business."
                  : "Answer the questions about your business first, so the right templates can be found."
              }
            />
          ) : (
            <Card>
              <TemplateList templates={rows} />
            </Card>
          )
        }
      </QueryState>
    </>
  );
}
