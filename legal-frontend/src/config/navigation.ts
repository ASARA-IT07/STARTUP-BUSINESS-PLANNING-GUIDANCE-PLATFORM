import type { Role } from "@/types/auth";

export interface NavItem {
  href: string;
  label: string;
  roles: readonly Role[];
}

const OWNER: Role[] = ["OWNER"];
const CURATOR: Role[] = ["CURATOR"];
const REVIEWER: Role[] = ["REVIEWER"];
const COMPLIANCE: Role[] = ["COMPLIANCE_REVIEWER"];
const ANY_REVIEWER: Role[] = ["REVIEWER", "COMPLIANCE_REVIEWER"];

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
  { href: "/legal/review", label: "Home", roles: ANY_REVIEWER },
  { href: "/legal/review/sources", label: "Sources", roles: REVIEWER },
  { href: "/legal/review/evidence", label: "Evidence", roles: COMPLIANCE },
  { href: "/legal/review/audit", label: "Audit log", roles: REVIEWER },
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

// Roles allowed on a page. null means anyone (settings, the development gallery).
export function rolesFor(pathname: string): readonly Role[] | null {
  if (isWithin(pathname, "/legal/dev")) return null;
  if (isWithin(pathname, "/legal/settings")) return null;
  const tabs = tabsFor(pathname);
  const match = [...tabs]
    .reverse()
    .find((tab) => isActiveTab(pathname, tab.href));
  return match?.roles ?? tabs[0].roles;
}
