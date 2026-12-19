"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useBusiness } from "@/context/BusinessContext";
import { services } from "@/services";
import { queryKeys } from "@/services/query-keys";
import type { FeedbackInput } from "@/types/assistant";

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
      else await api.saveFeedback(businessId, change.messageId, change.input);
    },
    onSuccess: () =>
      client.invalidateQueries({ queryKey: queryKeys.business(businessId) }),
  });
}
