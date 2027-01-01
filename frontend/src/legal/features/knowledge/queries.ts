"use client";

import { useQuery } from "@tanstack/react-query";
import { useBusiness } from "@/legal/context/BusinessContext";
import { services } from "@/legal/services";
import { queryKeys } from "@/legal/services/query-keys";

export function useSources() {
  return useQuery({
    queryKey: queryKeys.platform("sources"),
    queryFn: () => services.knowledge.listSources(),
  });
}

export function useSource(sourceId: string, versionId?: string) {
  return useQuery({
    queryKey: queryKeys.platform("source", sourceId, versionId ?? "current"),
    queryFn: () => services.knowledge.getSource(sourceId, versionId),
  });
}

export function useProvision(sourceId: string, provisionId: string) {
  return useQuery({
    queryKey: queryKeys.platform("provision", sourceId, provisionId),
    queryFn: () => services.knowledge.getProvision(sourceId, provisionId),
  });
}

export function useSearch(query: string) {
  return useQuery({
    queryKey: queryKeys.platform("search", query),
    queryFn: () => services.knowledge.search(query),
    enabled: query.trim() !== "",
  });
}

export function useTemplates() {
  const { type } = useBusiness().business;
  return useQuery({
    queryKey: queryKeys.platform("templates", type ?? ""),
    queryFn: async () => (type ? services.knowledge.listTemplates(type) : []),
  });
}
