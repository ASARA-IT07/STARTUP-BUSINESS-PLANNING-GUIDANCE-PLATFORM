import { Button } from "@/legal/components/ui/Button";

function Panel({
  title,
  message,
  children,
  role,
}: {
  title: string;
  message: string;
  children?: React.ReactNode;
  role?: "alert";
}) {
  return (
    <div
      role={role}
      className="flex flex-col items-center gap-2 rounded-card border border-dashed border-line bg-card px-4 py-10 text-center"
    >
      <h2 className="text-base font-bold text-heading">{title}</h2>
      <p className="max-w-md text-sm text-muted">{message}</p>
      {children}
    </div>
  );
}

export function EmptyState({
  title,
  message,
  children,
}: {
  title: string;
  message: string;
  children?: React.ReactNode;
}) {
  return (
    <Panel title={title} message={message}>
      {children}
    </Panel>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <Panel role="alert" title="Something went wrong" message={message}>
      {onRetry && <Button onClick={onRetry}>Try again</Button>}
    </Panel>
  );
}

export function NoPermission() {
  return (
    <Panel
      title="You don't have access to this page"
      message="Your current role can't open this. Choose a menu item available to you."
    />
  );
}

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" className="space-y-3 p-4">
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="h-16 animate-pulse rounded-xl bg-line-soft"
        />
      ))}
    </div>
  );
}
