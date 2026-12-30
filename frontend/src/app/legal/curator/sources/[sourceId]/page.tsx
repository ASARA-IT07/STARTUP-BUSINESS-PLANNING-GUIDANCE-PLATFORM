import { SourceWorkspace } from "@/legal/features/curator/SourceWorkspace";

export default async function Page({
  params,
}: {
  params: Promise<{ sourceId: string }>;
}) {
  return <SourceWorkspace {...await params} />;
}
