type ChoiceCardProps = {
  title: string;
  sub: string;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
};

export function ChoiceCard({ title, sub, selected, disabled, onSelect }: ChoiceCardProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
      className={`flex min-h-[74px] w-full flex-col justify-center rounded-md border px-4 py-3 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand focus-visible:ring-offset-2 ${
        selected
          ? "border-ob-brand bg-ob-brand text-white"
          : "border-ob-accent-732 bg-white text-black hover:border-ob-brand"
      } ${disabled ? "cursor-not-allowed opacity-45 hover:border-ob-accent-732" : ""}`}
    >
      <span className="text-[15px] font-semibold">{title}</span>
      <span className={`text-[15px] ${selected ? "text-ob-accent-941" : "text-[#27272a]"}`}>{sub}</span>
    </button>
  );
}
