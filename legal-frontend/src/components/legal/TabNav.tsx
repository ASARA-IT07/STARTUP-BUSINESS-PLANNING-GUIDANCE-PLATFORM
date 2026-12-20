"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActiveTab, tabsFor } from "@/config/navigation";
import { useAuth } from "@/context/AuthContext";
import { useReviewSetting } from "@/context/review-setting";

export function TabNav() {
  const pathname = usePathname();
  const { hasAnyRole } = useAuth();
  const { reviewOn } = useReviewSetting();
  const tabs = tabsFor(pathname).filter(
    (tab) =>
      hasAnyRole(tab.roles) &&
      (reviewOn || tab.href !== "/legal/review/evidence"),
  );
  if (tabs.length === 0) return null;

  return (
    <nav
      aria-label="Legal sections"
      className="overflow-x-auto border-b border-edge bg-white print:hidden"
    >
      <ul className="flex gap-2 px-4 py-2 sm:px-8">
        {tabs.map((tab) => {
          const active = isActiveTab(pathname, tab.href);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`block whitespace-nowrap rounded-xl px-4 py-2 text-sm ${active ? "bg-brand-soft font-semibold text-white" : "text-brand-text hover:bg-tint"}`}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
