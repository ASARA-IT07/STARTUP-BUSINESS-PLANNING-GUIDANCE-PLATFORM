import { PageTitle } from "@/components/page-title";
import { AssistantWorkspace } from "@/components/legal/assistant-workspace";

export default function AssistantPage() {
  return (
    <>
      <PageTitle
        title="Legal Assistant"
        description="Search published source records and their recorded metadata."
      />
      <AssistantWorkspace />
    </>
  );
}
