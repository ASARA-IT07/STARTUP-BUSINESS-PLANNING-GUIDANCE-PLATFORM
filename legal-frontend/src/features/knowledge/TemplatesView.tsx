"use client";

import Link from "next/link";
import { DemoRibbon } from "@/components/legal/DemoRibbon";
import { Disclaimer } from "@/components/legal/Disclaimer";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/layout";
import { QueryState } from "@/components/ui/QueryState";
import { EmptyState } from "@/components/ui/states";
import { useBusiness } from "@/context/BusinessContext";
import { useTemplates } from "@/features/knowledge/queries";
import { TemplateList } from "@/features/knowledge/TemplateList";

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
        description={`Approved templates for ${business.type} businesses.`}
        actions={<DemoRibbon />}
      />
      <Disclaimer />
      <QueryState query={templates}>
        {(rows) =>
          rows.length === 0 ? (
            <EmptyState
              title="No templates yet"
              message="None are approved for this type of business."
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
