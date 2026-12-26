"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, use } from "react";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from "@/legal/components/ui/states";
import { useAuth } from "@/legal/context/AuthContext";
import { createSessionStore } from "@/legal/context/session-store";
import { services } from "@/legal/services";
import { clearLegalCache, queryKeys } from "@/legal/services/query-keys";
import type { BusinessSummary } from "@/legal/types/business";

interface BusinessState {
  business: BusinessSummary;
  businesses: BusinessSummary[];
  selectBusiness: (businessId: string) => void;
}

const BusinessContext = createContext<BusinessState | null>(null);

// Curators and administrators have no business of their own. Owner pages are closed
// to them, so nothing is ever read with this empty id.
const NO_BUSINESS: BusinessSummary = {
  businessId: "",
  name: "",
  type: "Other",
  location: "",
  stage: "",
  classification: {
    sells: null,
    revenueModel: null,
    employeeCount: null,
    handlesFood: null,
    handlesAlcohol: null,
    importsExports: null,
    handlesCustomerData: null,
  },
};
const useStoredBusinessId = createSessionStore(
  "legal.dev.business",
  "demo-biz-a",
);

export function BusinessProvider({ children }: { children: React.ReactNode }) {
  const [businessId, setBusinessId] = useStoredBusinessId();
  const client = useQueryClient();
  const owner = useAuth().hasAnyRole(["OWNER"]);
  const { data, error, refetch } = useQuery({
    queryKey: queryKeys.businesses,
    queryFn: () => services.business.listBusinesses(),
    // Another module owns this, so ask again instead of trusting an old copy.
    staleTime: 0,
    // The server only answers this for owners.
    enabled: owner,
  });

  if (owner && error)
    return (
      <ErrorState message={error.message} onRetry={() => void refetch()} />
    );
  if (owner && !data) return <LoadingSkeleton />;
  const businesses = owner && data ? data : [];
  if (owner && businesses.length === 0) {
    return (
      <EmptyState
        title="No business yet"
        message="Create a business profile first."
      />
    );
  }

  const business =
    businesses.find((item) => item.businessId === businessId) ??
    businesses[0] ??
    NO_BUSINESS;
  const selectBusiness = (next: string) => {
    clearLegalCache(client);
    setBusinessId(next);
  };

  return (
    <BusinessContext value={{ business, businesses, selectBusiness }}>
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
