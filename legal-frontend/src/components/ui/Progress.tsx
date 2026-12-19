const clamp = (value: number) => Math.min(100, Math.max(0, Math.round(value)));

export function ProgressBar({
  value,
  label,
}: {
  value: number;
  label: string;
}) {
  const percent = clamp(value);
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm text-muted">
        <span>{label}</span>
        <span>{percent}%</span>
      </div>
      <progress
        aria-label={label}
        max={100}
        value={percent}
        className="h-2 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-brand [&::-webkit-progress-bar]:bg-line-soft [&::-webkit-progress-value]:bg-brand"
      />
    </div>
  );
}

export function ProgressRing({
  value,
  label,
}: {
  value: number;
  label: string;
}) {
  const percent = clamp(value);
  return (
    <div
      role="img"
      aria-label={`${label}: ${percent}%`}
      className="grid size-20 place-items-center rounded-full"
      style={{
        background: `conic-gradient(var(--color-brand) ${percent}%, var(--color-line-soft) 0)`,
      }}
    >
      <span className="grid size-14 place-items-center rounded-full bg-white text-sm font-bold text-brand">
        {percent}%
      </span>
    </div>
  );
}
