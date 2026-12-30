import { Workspace } from "@/features/assistant/Workspace";

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  return <Workspace conversationId={(await params).conversationId} />;
}
