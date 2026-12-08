import Link from "next/link";
import { legalNavigationItems } from "@/lib/navigation";

type LegalSubNavigationProps = {
  pathname: string;
};

export function LegalSubNavigation({ pathname }: LegalSubNavigationProps) {
  return (
    <div className="legal-subnav-shell">
      <nav aria-label="Legal sections" className="legal-tabs">
        {legalNavigationItems.map(({ href, label }) => {
          const isActive = pathname === href;

          return (
            <Link
              aria-current={isActive ? "page" : undefined}
              className="legal-tab"
              href={href}
              key={href}
            >
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
