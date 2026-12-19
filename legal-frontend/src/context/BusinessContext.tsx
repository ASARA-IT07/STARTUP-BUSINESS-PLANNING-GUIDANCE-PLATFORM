"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, use } from "react";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from "@/components/ui/states";
import { createSessionStore } from "@/context/session-store";
import { services } from "@/services";
import { clearLegalCache, queryKeys } from "@/services/query-keys";
import type { BusinessSummary } from "@/types/business";

interface BusinessState {
  business: BusinessSummary;
  businesses: BusinessSummary[];
  selectBusiness: (businessId: string) => void;
}

const BusinessContext = createContext<BusinessState | null>(null);
const useStoredBusinessId = createSessionStore(
  "legal.dev.business",
  "demo-biz-a",
);

export function BusinessProvider({ children }: { children: React.ReactNode }) {
  const [businessId, setBusinessId] = useStoredBusinessId();
  const client = useQueryClient();
  const { data, error, refetch } = useQuery({
    queryKey: queryKeys.businesses,
    queryFn: () => services.business.listBusinesses(),
    // Another module owns this, so ask again instead of trusting an old copy.
    staleTime: 0,
  });

  if (error)
    return (
      <ErrorState message={error.message} onRetry={() => void refetch()} />
    );
  if (!data) return <LoadingSkeleton />;
  if (data.length === 0) {
    return (
      <EmptyState
        title="No business yet"
        message="Create a business profile first."
      />
    );
  }

  const business =
    data.find((item) => item.businessId === businessId) ?? data[0];
  const selectBusiness = (next: string) => {
    clearLegalCache(client);
    setBusinessId(next);
  };

  return (
    <BusinessContext value={{ business, businesses: data, selectBusiness }}>
      {children}
    </BusinessContext>
  );
}

export function useBusiness() {
  const state = use(BusinessContext);
  if (!state)
    throw new Error("useBusiness must be used inside BusinessProvider");
  return state;
}
