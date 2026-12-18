import { Suspense } from "react";
import { PageTitle } from "@/components/page-title";
import { ChecklistBrowser } from "@/components/legal/checklist-browser";

export default function ChecklistPage() {
  return (
    <>
      <PageTitle
        title="Checklist"
        description="Review checklist items, supporting information, and progress."
      />
      <Suspense fallback={<div className="content-card">Loading checklist…</div>}>
        <ChecklistBrowser />
      </Suspense>
    </>
  );
}
