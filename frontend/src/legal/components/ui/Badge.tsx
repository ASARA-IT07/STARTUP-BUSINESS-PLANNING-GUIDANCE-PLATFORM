const TONES = {
  neutral: "bg-idle-soft text-idle-ink",
  info: "bg-tint text-heading",
  success: "bg-ok-soft text-ok-ink",
  warning: "bg-due-soft text-due-ink",
  danger: "bg-late-soft text-late-ink",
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
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
