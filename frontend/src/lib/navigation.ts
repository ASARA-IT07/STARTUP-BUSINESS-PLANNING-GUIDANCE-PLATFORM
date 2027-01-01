import {
  ArrowUpRight,
  Circle,
  FileText,
  House,
  LayoutDashboard,
  Scale,
  Wallet,
  type LucideIcon,
} from "lucide-react";

type WorkspaceNavigationItem = {
  href: string;
  label: string;
  icon: LucideIcon;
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

export function isLegalPath(pathname: string): boolean {
  return pathname === "/legal" || pathname.startsWith("/legal/");
}

export function getActiveWorkspaceHref(pathname: string): string | undefined {
  if (isLegalPath(pathname)) {
    return "/legal/overview";
  }

  return workspaceNavigationItems.find(
    (item) =>
      item.href === pathname ||
      (item.href !== "/" && pathname.startsWith(`${item.href}/`)),
  )?.href;
}

export function getWorkspaceTitle(pathname: string): string {
  if (isLegalPath(pathname)) {
    return "Legal";
  }

  return (
    workspaceNavigationItems.find(
      (item) =>
        item.href === pathname ||
        (item.href !== "/" && pathname.startsWith(`${item.href}/`)),
    )?.label ?? "Dashboard"
  );
}
