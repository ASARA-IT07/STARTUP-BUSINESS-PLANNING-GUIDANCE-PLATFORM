"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/Toast";
import { services } from "@/services";
import { queryKeys } from "@/services/query-keys";

const KEY = "review";
const VIEW = "evidence-view";

export const useSourceQueue = (enabled = true) =>
  useQuery({
    queryKey: queryKeys.platform(KEY, "sources"),
    queryFn: () => services.review.listSourceQueue(),
    enabled,
  });
export const useVersionReview = (versionId: string) =>
  useQuery({
    queryKey: queryKeys.platform(KEY, "version", versionId),
    queryFn: () => services.review.getVersionReview(versionId),
  });
export const useEvidenceQueue = (enabled = true) =>
  useQuery({
    queryKey: queryKeys.platform(KEY, "evidence"),
    queryFn: () => services.review.listEvidenceQueue(),
    enabled,
  });
// Fetched once per visit, because every fetch is logged as a view.
export const useEvidenceReview = (evidenceId: string) =>
  useQuery({
    queryKey: queryKeys.platform(KEY, VIEW, evidenceId),
    queryFn: () => services.review.openEvidence(evidenceId),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });
export const useReviewFile = (evidenceId: string, versionId: string) =>
  useQuery({
    queryKey: queryKeys.platform(KEY, "file", evidenceId, versionId),
    queryFn: () => services.review.getEvidenceFile(evidenceId, versionId),
    staleTime: Infinity,
    gcTime: 0,
  });
export const useAudit = () =>
  useQuery({
    queryKey: queryKeys.platform(KEY, "audit"),
    queryFn: () => services.review.listAudit(),
  });

// A decision can change what owners see, so everything Legal is refreshed.
export function useReviewAction() {
  const client = useQueryClient();
  const toast = useToast();
  const mutation = useMutation({
    mutationFn: (work: () => Promise<unknown>) => work(),
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: ["legal"],
        predicate: (query) => !query.queryKey.includes(VIEW),
      }),
    onError: (error) => toast(error.message),
  });
  const run = (work: () => Promise<unknown>, done: string, then?: () => void) =>
    mutation.mutate(work, {
      onSuccess: () => {
        if (done) toast(done);
        then?.();
      },
    });
  return { run, pending: mutation.isPending };
}
