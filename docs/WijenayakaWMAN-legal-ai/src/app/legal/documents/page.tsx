import { Suspense } from "react";
import { PageTitle } from "@/components/page-title";
import { DocumentsWorkspace } from "@/components/legal/documents-workspace";

export default function DocumentsPage() {
  return (
    <>
      <PageTitle
        title="Documents"
        description="Manage supporting evidence and legal source records."
      />
      <Suspense fallback={<div className="content-card">Loading documents…</div>}>
        <DocumentsWorkspace />
      </Suspense>
    </>
  );
}
