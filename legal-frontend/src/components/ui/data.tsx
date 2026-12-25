export function KeyValueList({
  items,
}: {
  items: { label: string; value: React.ReactNode }[];
}) {
  return (
    <dl className="divide-y divide-row">
      {items.map((item) => (
        <div
          key={item.label}
          className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3 first:pt-0 last:pb-0"
        >
          <dt className="text-[13px] text-muted">{item.label}</dt>
          <dd className="min-w-0 text-right text-sm font-semibold break-words text-title">
            {item.value}
          </dd>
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
