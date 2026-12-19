import type { QueryClient } from "@tanstack/react-query";

// Every business-owned key contains the businessId, so results can never be shared.
export const queryKeys = {
  businesses: ["businesses"],
  business: (businessId: string, ...rest: string[]) => [
    "legal",
    businessId,
    ...rest,
  ],
  platform: (...rest: string[]) => ["legal", "platform", ...rest],
};

export function clearLegalCache(client: QueryClient) {
  client.removeQueries({ queryKey: ["legal"] });
}
