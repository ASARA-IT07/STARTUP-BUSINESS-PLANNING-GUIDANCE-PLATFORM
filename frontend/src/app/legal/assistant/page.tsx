import { Workspace } from "@/legal/features/assistant/Workspace";

export default async function AssistantPage({
  searchParams,
}: {
  searchParams: Promise<{ requirement?: string | string[] }>;
}) {
  const { requirement } = await searchParams;
  return (
    <Workspace
      requirementId={typeof requirement === "string" ? requirement : null}
    />
  );
}
