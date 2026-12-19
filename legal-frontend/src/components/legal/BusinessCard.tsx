export function BusinessCard({ name }: { name: string }) {
  return (
    <div className="px-6">
      <p className="mb-4 text-[11px] font-semibold uppercase tracking-wide text-gray-600">
        Current Business
      </p>
      <div className="rounded-xl bg-brand-soft px-3 py-1.5 shadow-lg">
        <p className="font-semibold text-white">{name}</p>
        <p className="text-sm text-green-100">Business profile</p>
      </div>
    </div>
  );
}
