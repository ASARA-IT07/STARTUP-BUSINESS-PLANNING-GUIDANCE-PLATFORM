"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useBusiness } from "@/legal/context/BusinessContext";
import { services } from "@/legal/services";
import { queryKeys } from "@/legal/services/query-keys";
import type { ActionDetails, LegalAction } from "@/legal/types/action";
import type { ActionStatus } from "@/legal/types/status";

export function useActions() {
  const { businessId } = useBusiness().business;
  return useQuery({
    queryKey: queryKeys.business(businessId, "actions"),
    queryFn: () => services.actions.listActions(businessId),
  });
}

export type ActionChange =
  | {
      type: "create";
      details: ActionDetails;
      source?: Pick<LegalAction, "origin" | "evidenceId">;
    }
  | { type: "update"; id: string; details: ActionDetails }
  | { type: "status"; id: string; status: ActionStatus }
  | { type: "delete"; id: string };

export function useActionChange() {
  const { businessId } = useBusiness().business;
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (change: ActionChange) => {
      const api = services.actions;
      switch (change.type) {
        case "create":
          await api.createAction(businessId, change.details, change.source);
          break;
        case "update":
          await api.updateAction(businessId, change.id, change.details);
          break;
        case "status":
          await api.setActionStatus(businessId, change.id, change.status);
          break;
        case "delete":
          await api.deleteAction(businessId, change.id);
      }
    },
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: queryKeys.business(businessId, "actions"),
      }),
  });
}
