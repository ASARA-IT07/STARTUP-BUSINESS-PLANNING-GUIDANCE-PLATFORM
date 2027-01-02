"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AREAS, isActiveTab, tabsFor } from "@/legal/config/navigation";
import { useAuth } from "@/legal/context/AuthContext";

interface Item {
  href: string;
  label: string;
  active: boolean;
}

// One row of round links. Every Legal menu uses it, so they all look the same.
function Row({ label, items }: { label: string; items: Item[] }) {
  return (
    <nav aria-label={label} className="overflow-x-auto print:hidden">
      <ul className="flex gap-2 px-4 pt-4 pb-1 sm:px-8">
        {items.map(({ href, label: text, active }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={`block whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold ${active ? "border-brand bg-brand text-white" : "border-card-edge bg-card text-brand hover:bg-tint"}`}
            >
              {text}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// The pages of the area you are in. Someone with several roles can also move
// between their areas; an account with one role never sees that row.
export function SubNav() {
  const pathname = usePathname();
  const { roles, hasAnyRole } = useAuth();
  const areas = AREAS.filter((area) => roles.includes(area.role));
  const current =
    AREAS.slice(1).find((area) => pathname.startsWith(area.href)) ?? AREAS[0];
  const tabs = tabsFor(pathname).filter((tab) => hasAnyRole(tab.roles));

  return (
    <>
      {areas.length > 1 && (
        <Row
          label="Legal areas"
          items={areas.map((area) => ({ ...area, active: area === current }))}
        />
      )}
      {tabs.length > 0 && (
        <Row
          label="Legal sections"
          items={tabs.map(({ href, label }) => ({
            href,
            label,
            active: isActiveTab(pathname, href),
          }))}
        />
      )}
    </>
  );
}
