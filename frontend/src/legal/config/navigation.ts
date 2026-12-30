import type { Role } from "@/legal/types/auth";

export interface NavItem {
  href: string;
  label: string;
  roles: readonly Role[];
}

const OWNER: Role[] = ["OWNER"];
const CURATOR: Role[] = ["CURATOR"];
const ADMIN: Role[] = ["ADMIN"];

// The home of each role's part of Legal.
export const AREAS: { href: string; label: string; role: Role }[] = [
  { href: "/legal", label: "My business", role: "OWNER" },
  { href: "/legal/curator", label: "Legal curator", role: "CURATOR" },
  { href: "/legal/review", label: "Administration", role: "ADMIN" },
];

export const OWNER_TABS: NavItem[] = [
  { href: "/legal", label: "Overview", roles: OWNER },
  { href: "/legal/checklist", label: "Checklist", roles: OWNER },
  { href: "/legal/evidence", label: "Evidence", roles: OWNER },
  { href: "/legal/action-plan", label: "Action plan", roles: OWNER },
  { href: "/legal/deadlines", label: "Deadlines", roles: OWNER },
  { href: "/legal/knowledge", label: "Knowledge base", roles: OWNER },
  { href: "/legal/assistant", label: "Assistant", roles: OWNER },
];

export const CURATOR_TABS: NavItem[] = [
  { href: "/legal/curator", label: "Home", roles: CURATOR },
  { href: "/legal/curator/sources", label: "Sources", roles: CURATOR },
  { href: "/legal/curator/templates", label: "Templates", roles: CURATOR },
  { href: "/legal/curator/reports", label: "Reports", roles: CURATOR },
];

export const REVIEW_TABS: NavItem[] = [
  { href: "/legal/review", label: "Home", roles: ADMIN },
  { href: "/legal/review/sources", label: "Sources", roles: ADMIN },
  { href: "/legal/review/audit", label: "Audit log", roles: ADMIN },
];

const isWithin = (pathname: string, base: string) =>
  pathname === base || pathname.startsWith(`${base}/`);

export function tabsFor(pathname: string): NavItem[] {
  if (isWithin(pathname, "/legal/curator")) return CURATOR_TABS;
  if (isWithin(pathname, "/legal/review")) return REVIEW_TABS;
  return OWNER_TABS;
}

// Area home tabs match exactly; other tabs also match their sub-pages.
export function isActiveTab(pathname: string, href: string) {
  const isHome = ["/legal", "/legal/curator", "/legal/review"].includes(href);
  return isHome ? pathname === href : isWithin(pathname, href);
}

// Roles allowed on a page. null means anyone (settings, the way in).
export function rolesFor(pathname: string): readonly Role[] | null {
  if (isWithin(pathname, "/legal/settings")) return null;
  // Only sends each role to its own area.
  if (pathname === "/legal/overview") return null;
  const tabs = tabsFor(pathname);
  const match = [...tabs]
    .reverse()
    .find((tab) => isActiveTab(pathname, tab.href));
  return match?.roles ?? tabs[0].roles;
}
