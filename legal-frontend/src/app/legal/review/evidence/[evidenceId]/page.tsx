import { EvidenceReview } from "@/features/review/EvidenceReview";

export default async function Page({
  params,
}: {
  params: Promise<{ evidenceId: string }>;
}) {
  return <EvidenceReview {...await params} />;
}
