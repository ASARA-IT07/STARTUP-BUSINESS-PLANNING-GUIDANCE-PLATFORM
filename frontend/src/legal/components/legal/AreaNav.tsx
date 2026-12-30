"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AREAS } from "@/legal/config/navigation";
import { useAuth } from "@/legal/context/AuthContext";

// Moves between the Legal areas. The shared sidebar has one Legal link, so staff
// reach their own area here. An owner has one area and sees nothing extra.
export function AreaNav() {
  const pathname = usePathname();
  const { roles } = useAuth();
  const areas = AREAS.filter((area) => roles.includes(area.role));
  if (areas.length === 0 || roles.join() === "OWNER") return null;
  const current =
    AREAS.slice(1).find((area) => pathname.startsWith(area.href)) ?? AREAS[0];

  return (
    <nav
      aria-label="Legal areas"
      className="overflow-x-auto border-b border-edge bg-card print:hidden"
    >
      <ul className="flex gap-6 px-4 sm:px-8">
        {areas.map((area) => {
          const active = area === current;
          return (
            <li key={area.href}>
              <Link
                href={area.href}
                aria-current={active ? "page" : undefined}
                className={`block whitespace-nowrap border-b-2 py-3 text-sm font-semibold ${active ? "border-brand text-brand" : "border-transparent text-muted hover:text-brand"}`}
              >
                {area.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
