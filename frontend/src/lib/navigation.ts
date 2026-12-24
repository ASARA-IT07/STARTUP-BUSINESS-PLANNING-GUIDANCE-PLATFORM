import {
  ArrowUpRight,
  BookOpenText,
  CalendarDays,
  CheckSquare2,
  Circle,
  FileText,
  House,
  LayoutDashboard,
  ListChecks,
  Scale,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type NavigationItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

type WorkspaceNavigationItem = NavigationItem & {
  description: string;
};

export const workspaceNavigationItems: WorkspaceNavigationItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    description: "The workspace dashboard is not available in this preview.",
  },
  {
    href: "/tasks",
    label: "Tasks",
    icon: Circle,
    description: "Task management is not available in this preview.",
  },
  {
    href: "/products-and-services",
    label: "Products and Services",
    icon: FileText,
    description:
      "Products and services management is not available in this preview.",
  },
  {
    href: "/money",
    label: "Money",
    icon: Wallet,
    description: "Money management is not available in this preview.",
  },
  {
    href: "/marketing",
    label: "Marketing",
    icon: ArrowUpRight,
    description: "Marketing tools are not available in this preview.",
  },
  {
    href: "/organization",
    label: "Organization",
    icon: House,
    description:
      "Organization management is not available in this preview.",
  },
  {
    href: "/legal/overview",
    label: "Legal",
    icon: Scale,
    description: "Legal workspace",
  },
];

export const legalNavigationItems: NavigationItem[] = [
  { href: "/legal/overview", label: "Overview", icon: LayoutDashboard },
  { href: "/legal/business-profile", label: "Business Profile", icon: FileText },
  { href: "/legal/checklist", label: "Checklist", icon: ListChecks },
  { href: "/legal/action-plan", label: "Action Plan", icon: CheckSquare2 },
  { href: "/legal/deadlines", label: "Deadlines", icon: CalendarDays },
  { href: "/legal/documents", label: "Documents", icon: FileText },
  { href: "/legal/knowledge-base", label: "Knowledge Base", icon: BookOpenText },
];

export function isLegalPath(pathname: string): boolean {
  return pathname === "/legal" || pathname.startsWith("/legal/");
}

export function getActiveWorkspaceHref(pathname: string): string | undefined {
  if (isLegalPath(pathname)) {
    return "/legal/overview";
  }

  return workspaceNavigationItems.find((item) => item.href === pathname)?.href;
}

export function getWorkspaceTitle(pathname: string): string {
  if (isLegalPath(pathname)) {
    return "Legal";
  }

  return (
    workspaceNavigationItems.find((item) => item.href === pathname)?.label ??
    "Dashboard"
  );
}
