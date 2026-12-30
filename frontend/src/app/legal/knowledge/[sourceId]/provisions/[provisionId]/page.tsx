import { ProvisionView } from "@/legal/features/knowledge/ProvisionView";

export default async function ProvisionPage({
  params,
}: {
  params: Promise<{ sourceId: string; provisionId: string }>;
}) {
  return <ProvisionView {...await params} />;
}
