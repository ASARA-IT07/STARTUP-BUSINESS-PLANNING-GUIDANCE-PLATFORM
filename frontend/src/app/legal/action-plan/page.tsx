import { ActionPlan } from "@/legal/features/action-plan/ActionPlan";

export default async function ActionPlanPage({
  searchParams,
}: {
  searchParams: Promise<{ requirement?: string | string[] }>;
}) {
  const { requirement } = await searchParams;
  return (
    <ActionPlan
      addFor={typeof requirement === "string" ? requirement : undefined}
    />
  );
}
