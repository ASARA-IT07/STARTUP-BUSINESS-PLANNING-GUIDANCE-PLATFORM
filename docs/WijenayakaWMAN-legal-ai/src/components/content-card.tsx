import type { LucideIcon } from "lucide-react";

type ContentCardProps = {
  title: string;
  icon: LucideIcon;
  children: React.ReactNode;
  className?: string;
};

export function ContentCard({
  title,
  icon: Icon,
  children,
  className = "",
}: ContentCardProps) {
  return (
    <section className={`content-card ${className}`.trim()}>
      <div className="content-card-heading">
        <span className="content-card-icon" aria-hidden="true">
          <Icon size={18} strokeWidth={1.8} />
        </span>
        <h2 className="content-card-title">{title}</h2>
      </div>
      {children}
    </section>
  );
}
