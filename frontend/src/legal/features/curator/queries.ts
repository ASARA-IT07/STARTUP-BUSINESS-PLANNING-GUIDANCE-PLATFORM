"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/legal/components/ui/Toast";
import { services } from "@/legal/services";
import { queryKeys } from "@/legal/services/query-keys";

const KEY = "curator";

export const useCuratorSources = () =>
  useQuery({
    queryKey: queryKeys.platform(KEY, "sources"),
    queryFn: () => services.curator.listSources(),
  });
export const useCuratorSource = (sourceId: string) =>
  useQuery({
    queryKey: queryKeys.platform(KEY, "source", sourceId),
    queryFn: () => services.curator.getSource(sourceId),
  });
export const useCuratorTemplates = () =>
  useQuery({
    queryKey: queryKeys.platform(KEY, "templates"),
    queryFn: () => services.curator.listTemplates(),
  });
export const useReports = () =>
  useQuery({
    queryKey: queryKeys.platform(KEY, "reports"),
    queryFn: () => services.curator.listReports(),
  });

// Runs a curator function, refreshes the lists and says what happened.
export function useCuratorAction() {
  const client = useQueryClient();
  const toast = useToast();
  const mutation = useMutation({
    mutationFn: (work: () => Promise<unknown>) => work(),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: queryKeys.platform() }),
    onError: (error) => toast(error.message),
  });
  const run = <T>(
    work: () => Promise<T>,
    done: string,
    then?: (result: T) => void,
  ) =>
    mutation.mutate(work, {
      onSuccess: (result) => {
        toast(done);
        then?.(result as T);
      },
    });
  return { run, pending: mutation.isPending };
}

export const useRequirementOptions = () =>
  useQuery({
    queryKey: [...queryKeys.platform(), "curator", "requirement-options"],
    queryFn: () => services.curator.listRequirementOptions(),
  });
