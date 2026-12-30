"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/legal/components/ui/Toast";
import { services } from "@/legal/services";
import { queryKeys } from "@/legal/services/query-keys";

const KEY = "review";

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
    onSuccess: () => client.invalidateQueries({ queryKey: ["legal"] }),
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
