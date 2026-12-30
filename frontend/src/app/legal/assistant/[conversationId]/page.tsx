import { Workspace } from "@/legal/features/assistant/Workspace";

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  return <Workspace conversationId={(await params).conversationId} />;
}
