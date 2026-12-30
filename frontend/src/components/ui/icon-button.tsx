import type { LucideIcon } from "lucide-react";

type IconButtonProps = {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  className?: string;
  controls?: string;
  expanded?: boolean;
  children?: React.ReactNode;
};

export function IconButton({
  label,
  icon: Icon,
  onClick,
  className = "",
  controls,
  expanded,
  children,
}: IconButtonProps) {
  return (
    <button
      aria-controls={controls}
      aria-expanded={expanded}
      aria-label={label}
      className={`icon-button ${className}`.trim()}
      onClick={onClick}
      type="button"
    >
      <Icon aria-hidden="true" size={19} strokeWidth={1.8} />
      {children}
    </button>
  );
}
