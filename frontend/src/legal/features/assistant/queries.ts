"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useBusiness } from "@/legal/context/BusinessContext";
import { services } from "@/legal/services";
import { queryKeys } from "@/legal/services/query-keys";
import type { FeedbackInput } from "@/legal/types/assistant";

export function useConversations() {
  const { businessId } = useBusiness().business;
  return useQuery({
    queryKey: queryKeys.business(businessId, "conversations"),
    queryFn: () => services.assistant.listConversations(businessId),
  });
}

export function useMessages(conversationId: string | null) {
  const { businessId } = useBusiness().business;
  return useQuery({
    queryKey: queryKeys.business(businessId, "messages", conversationId ?? ""),
    queryFn: () => services.assistant.listMessages(businessId, conversationId!),
    enabled: conversationId !== null,
  });
}

export function useFeedback() {
  const { businessId } = useBusiness().business;
  return useQuery({
    queryKey: queryKeys.business(businessId, "feedback"),
    queryFn: () => services.assistant.listFeedback(businessId),
  });
}

export type AssistantChange =
  | { type: "rename"; id: string; title: string }
  | { type: "archive"; id: string; archived: boolean }
  | { type: "pin"; id: string; pinned: boolean }
  | { type: "delete"; id: string }
  | { type: "feedback"; messageId: string; input: FeedbackInput };

export function useAssistantChange() {
  const { businessId } = useBusiness().business;
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (change: AssistantChange) => {
      const api = services.assistant;
      if (change.type === "rename")
        await api.renameConversation(businessId, change.id, change.title);
      else if (change.type === "archive")
        await api.setArchived(businessId, change.id, change.archived);
      else if (change.type === "pin")
        await (change.pinned ? api.pinConversation : api.unpinConversation)(
          businessId,
          change.id,
        );
      else if (change.type === "delete")
        await api.deleteConversation(businessId, change.id);
      else await api.saveFeedback(businessId, change.messageId, change.input);
    },
    // After a delete, only the list is loaded again: the messages are gone.
    onSuccess: (_, change) =>
      client.invalidateQueries({
        queryKey:
          change.type === "delete"
            ? queryKeys.business(businessId, "conversations")
            : queryKeys.business(businessId),
      }),
  });
}
