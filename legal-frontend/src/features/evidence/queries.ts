"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useBusiness } from "@/context/BusinessContext";
import { services } from "@/services";
import { queryKeys } from "@/services/query-keys";
import type { EvidenceDetails } from "@/types/evidence";

export function useEvidenceList() {
  const { businessId } = useBusiness().business;
  return useQuery({
    queryKey: queryKeys.business(businessId, "evidence"),
    queryFn: () => services.evidence.listEvidence(businessId),
  });
}

export function useEvidence(evidenceId: string) {
  const { businessId } = useBusiness().business;
  return useQuery({
    queryKey: queryKeys.business(businessId, "evidence", evidenceId),
    queryFn: () => services.evidence.getEvidence(businessId, evidenceId),
  });
}

export function useEvidenceFile(evidenceId: string, versionId: string) {
  const { businessId } = useBusiness().business;
  return useQuery({
    queryKey: queryKeys.business(businessId, "file", evidenceId, versionId),
    queryFn: () => services.evidence.getFile(businessId, evidenceId, versionId),
  });
}

export type EvidenceChange =
  | { type: "update"; details: EvidenceDetails }
  | { type: "replace"; file: File }
  | { type: "submit" }
  | { type: "withdraw" }
  | { type: "delete" };

// Refreshes everything for this business, except records that were just deleted.
function useRefresh() {
  const { businessId } = useBusiness().business;
  const client = useQueryClient();
  return (deletedId?: string) =>
    client.invalidateQueries({
      queryKey: queryKeys.business(businessId),
      predicate: (query) => !deletedId || !query.queryKey.includes(deletedId),
    });
}

export function useCreateEvidence() {
  const { businessId } = useBusiness().business;
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (input: {
      requirementId: string;
      details: EvidenceDetails;
      file: File;
    }) =>
      services.evidence.createEvidence(
        businessId,
        input.requirementId,
        input.details,
        input.file,
      ),
    onSuccess: () => refresh(),
  });
}

export function useEvidenceChange(evidenceId: string) {
  const { businessId } = useBusiness().business;
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (change: EvidenceChange) => {
      const api = services.evidence;
      switch (change.type) {
        case "update":
          await api.updateEvidence(businessId, evidenceId, change.details);
          break;
        case "replace":
          await api.replaceFile(businessId, evidenceId, change.file);
          break;
        case "submit":
          await api.submitEvidence(businessId, evidenceId);
          break;
        case "withdraw":
          await api.withdrawEvidence(businessId, evidenceId);
          break;
        case "delete":
          await api.deleteEvidence(businessId, evidenceId);
      }
    },
    onSuccess: (_result, change) =>
      refresh(change.type === "delete" ? evidenceId : undefined),
  });
}
