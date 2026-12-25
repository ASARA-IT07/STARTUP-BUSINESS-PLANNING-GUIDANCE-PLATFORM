import { NewEvidence } from "@/legal/features/evidence/NewEvidence";

export default async function NewEvidencePage({
  searchParams,
}: {
  searchParams: Promise<{ requirement?: string | string[] }>;
}) {
  const { requirement } = await searchParams;
  return (
    <NewEvidence
      requested={typeof requirement === "string" ? requirement : undefined}
    />
  );
}
