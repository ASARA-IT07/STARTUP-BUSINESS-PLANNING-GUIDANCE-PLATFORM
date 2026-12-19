export function KeyValueList({
  items,
}: {
  items: { label: string; value: React.ReactNode }[];
}) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.label}>
          <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
            {item.label}
          </dt>
          <dd className="text-sm">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Timeline({
  items,
}: {
  items: { id: string; title: string; detail: string }[];
}) {
  return (
    <ol className="space-y-4 border-l-2 border-line pl-4">
      {items.map((item) => (
        <li key={item.id}>
          <p className="text-sm font-semibold text-heading">{item.title}</p>
          <p className="text-xs text-muted">{item.detail}</p>
        </li>
      ))}
    </ol>
  );
}
