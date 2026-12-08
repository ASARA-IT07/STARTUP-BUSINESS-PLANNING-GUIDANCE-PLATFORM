import { PageTitle } from "@/components/page-title";
import { ActionPlanWorkspace } from "@/components/legal/action-plan-workspace";

export default function ActionPlanPage() {
  return (
    <>
      <PageTitle
        title="Action Plan"
        description="Organize the preparation steps linked to your checklist."
      />
      <ActionPlanWorkspace />
    </>
  );
}
