export function Card({
  title,
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="card-surface p-6">
      {title && <h2 className="mb-4 text-xl font-bold text-title">{title}</h2>}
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
    <div className="card-surface p-6">
      <p className="text-[13px] text-muted">{label}</p>
      <p className="mt-1 text-[32px] leading-tight font-bold text-brand">
        {value}
      </p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}
