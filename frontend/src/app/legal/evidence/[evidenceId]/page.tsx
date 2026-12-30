import { EvidenceDetail } from "@/legal/features/evidence/EvidenceDetail";

export default async function EvidenceDetailPage({
  params,
}: {
  params: Promise<{ evidenceId: string }>;
}) {
  return <EvidenceDetail evidenceId={(await params).evidenceId} />;
}
