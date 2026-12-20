export function BusinessCard({ name }: { name: string }) {
  return (
    <div className="px-6">
      <p className="mb-3 text-xs font-semibold tracking-[0.08em] text-muted uppercase">
        Current Business
      </p>
      <div className="rounded-2xl bg-brand-soft px-4 py-3 shadow-card-hover">
        <p className="font-bold break-words text-white">{name}</p>
        <p className="text-sm text-white">Business profile</p>
      </div>
    </div>
  );
}
