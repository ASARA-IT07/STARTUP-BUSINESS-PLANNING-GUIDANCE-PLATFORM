import { RequirementEditor } from "@/legal/features/curator/RequirementEditor";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ requirementId: string }>;
  searchParams: Promise<{ source?: string; version?: string }>;
}) {
  const { source = "", version = "" } = await searchParams;
  return (
    <RequirementEditor
      requirementId={(await params).requirementId}
      sourceId={source}
      versionId={version}
    />
  );
}
