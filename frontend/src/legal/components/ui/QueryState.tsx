import type { UseQueryResult } from "@tanstack/react-query";
import { ErrorState, LoadingSkeleton } from "@/legal/components/ui/states";

// The loading and error states every data section needs.
export function QueryState<T>({
  query,
  children,
}: {
  query: UseQueryResult<T>;
  children: (data: T) => React.ReactNode;
}) {
  if (query.error) {
    return (
      <ErrorState
        message={query.error.message}
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (query.data === undefined) return <LoadingSkeleton rows={2} />;
  return children(query.data);
}
