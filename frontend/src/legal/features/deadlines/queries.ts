"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useBusiness } from "@/legal/context/BusinessContext";
import { services } from "@/legal/services";
import { queryKeys } from "@/legal/services/query-keys";
import type {
  InternalDeadlineDetails,
  NewReminder,
} from "@/legal/types/deadline";

export function useDeadlines() {
  const { businessId } = useBusiness().business;
  return useQuery({
    queryKey: queryKeys.business(businessId, "deadlines"),
    queryFn: () => services.deadlines.listDeadlines(businessId),
  });
}

export function useReminders() {
  const { businessId } = useBusiness().business;
  return useQuery({
    queryKey: queryKeys.business(businessId, "reminders"),
    queryFn: () => services.deadlines.listReminders(businessId),
    // The top bar asks on every page, also for users without a business.
    enabled: businessId !== "",
  });
}

export type DeadlineChange =
  | { type: "create"; details: InternalDeadlineDetails }
  | { type: "update"; id: string; details: InternalDeadlineDetails }
  | { type: "done"; id: string; done: boolean }
  | { type: "delete"; id: string }
  | { type: "remind"; reminder: NewReminder }
  | { type: "dismissReminder"; id: string }
  | { type: "deleteReminder"; id: string };

export function useDeadlineChange() {
  const { businessId } = useBusiness().business;
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (change: DeadlineChange) => {
      const api = services.deadlines;
      switch (change.type) {
        case "create":
          await api.createDeadline(businessId, change.details);
          break;
        case "update":
          await api.updateDeadline(businessId, change.id, change.details);
          break;
        case "done":
          await api.setDeadlineDone(businessId, change.id, change.done);
          break;
        case "delete":
          await api.deleteDeadline(businessId, change.id);
          break;
        case "remind":
          await api.createReminder(businessId, change.reminder);
          break;
        case "dismissReminder":
          await api.dismissReminder(businessId, change.id);
          break;
        case "deleteReminder":
          await api.deleteReminder(businessId, change.id);
      }
    },
    onSuccess: () =>
      client.invalidateQueries({ queryKey: queryKeys.business(businessId) }),
  });
}
