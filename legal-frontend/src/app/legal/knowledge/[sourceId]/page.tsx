import { SourceView } from "@/features/knowledge/SourceView";

export default async function SourcePage({
  params,
}: {
  params: Promise<{ sourceId: string }>;
}) {
  return <SourceView sourceId={(await params).sourceId} />;
}
