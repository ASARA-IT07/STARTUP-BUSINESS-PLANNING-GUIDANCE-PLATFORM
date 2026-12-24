import Link from "next/link";
import type { LucideIcon } from "lucide-react";

type NavigationItemProps = {
  href: string;
  icon: LucideIcon;
  isActive: boolean;
  label: string;
  onNavigate: () => void;
};

export function NavigationItem({
  href,
  icon: Icon,
  isActive,
  label,
  onNavigate,
}: NavigationItemProps) {
  return (
    <Link
      aria-current={isActive ? "page" : undefined}
      className="navigation-item"
      href={href}
      onClick={onNavigate}
    >
      <Icon aria-hidden="true" size={17} strokeWidth={1.8} />
      <span>{label}</span>
    </Link>
  );
}
