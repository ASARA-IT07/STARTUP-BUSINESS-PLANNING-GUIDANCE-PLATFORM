import { VersionEditor } from "@/legal/features/curator/VersionEditor";

export default async function Page({
  params,
}: {
  params: Promise<{ sourceId: string; versionId: string }>;
}) {
  return <VersionEditor {...await params} />;
}
