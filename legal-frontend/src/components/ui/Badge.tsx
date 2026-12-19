const TONES = {
  neutral: "border-line-soft bg-surface text-muted",
  info: "border-line bg-field text-heading",
  success: "border-accent-border bg-tint text-brand-deep",
  warning: "border-amber-600 bg-white text-amber-700",
  danger: "border-danger bg-red-50 text-danger",
};

export type Tone = keyof typeof TONES;

// Colour is never the only signal: the text always says what the state is.
export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: Tone;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
