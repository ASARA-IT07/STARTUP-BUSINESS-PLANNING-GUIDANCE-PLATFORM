import { RequirementDetail } from "@/legal/features/checklist/RequirementDetail";

export default async function RequirementPage({
  params,
}: {
  params: Promise<{ requirementId: string }>;
}) {
  return <RequirementDetail requirementId={(await params).requirementId} />;
}
