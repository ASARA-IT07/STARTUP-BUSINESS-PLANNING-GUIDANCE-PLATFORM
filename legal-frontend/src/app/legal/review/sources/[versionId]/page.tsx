import { SourceReview } from "@/features/review/SourceReview";

export default async function Page({
  params,
}: {
  params: Promise<{ versionId: string }>;
}) {
  return <SourceReview {...await params} />;
}
