"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActiveTab, tabsFor } from "@/legal/config/navigation";
import { useAuth } from "@/legal/context/AuthContext";

export function TabNav() {
  const pathname = usePathname();
  const { hasAnyRole } = useAuth();
  const tabs = tabsFor(pathname).filter((tab) => hasAnyRole(tab.roles));
  if (tabs.length === 0) return null;

  return (
    <nav
      aria-label="Legal sections"
      className="overflow-x-auto bg-page print:hidden"
    >
      <ul className="flex gap-2 px-4 py-2 sm:px-8">
        {tabs.map((tab) => {
          const active = isActiveTab(pathname, tab.href);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`block whitespace-nowrap rounded-full border px-4 py-2 text-sm ${active ? "border-brand bg-brand font-bold text-white" : "border-card-edge bg-card text-title hover:bg-tint"}`}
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
