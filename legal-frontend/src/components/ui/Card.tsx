export function Card({
  title,
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-line-soft bg-white p-4 shadow-sm">
      {title && (
        <h2 className="mb-3 text-base font-bold text-heading">{title}</h2>
      )}
      {children}
    </section>
  );
}

export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-line-soft bg-surface p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="text-3xl font-bold text-brand">{value}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}
