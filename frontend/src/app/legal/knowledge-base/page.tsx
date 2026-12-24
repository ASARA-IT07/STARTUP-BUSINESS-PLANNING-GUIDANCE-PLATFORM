import { Suspense } from "react";
import { PageTitle } from "@/components/page-title";
import { KnowledgeBaseBrowser } from "@/components/legal/knowledge-base-browser";

export default function KnowledgeBasePage() {
  return (
    <>
      <PageTitle
        title="Knowledge Base"
        description="Review source records published to your Knowledge Base."
      />
      <Suspense fallback={<div className="content-card">Loading source records…</div>}>
        <KnowledgeBaseBrowser />
      </Suspense>
    </>
  );
}
