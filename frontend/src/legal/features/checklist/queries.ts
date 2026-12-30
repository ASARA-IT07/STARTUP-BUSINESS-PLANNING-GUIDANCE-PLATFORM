"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useBusiness } from "@/legal/context/BusinessContext";
import { services } from "@/legal/services";
import { queryKeys } from "@/legal/services/query-keys";

export function useChecklist() {
  const { businessId } = useBusiness().business;
  return useQuery({
    queryKey: queryKeys.business(businessId, "checklist"),
    queryFn: () => services.requirements.listChecklist(businessId),
  });
}

export function useRequirement(requirementId: string) {
  const { businessId } = useBusiness().business;
  return useQuery({
    queryKey: queryKeys.business(businessId, "checklist", requirementId),
    queryFn: () =>
      services.requirements.getChecklistEntry(businessId, requirementId),
  });
}

export function useCompletion(requirementId: string) {
  const { businessId } = useBusiness().business;
  const client = useQueryClient();
  return useMutation({
    mutationFn: (complete: boolean) =>
      complete
        ? services.requirements.confirmRequirement(businessId, requirementId)
        : services.requirements.reopenRequirement(businessId, requirementId),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: queryKeys.business(businessId) }),
  });
}
