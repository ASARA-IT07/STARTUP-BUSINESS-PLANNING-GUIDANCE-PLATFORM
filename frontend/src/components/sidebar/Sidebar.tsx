"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Circle,
  FileText,
  Wallet,
  ArrowUpRight,
  House,
  Check,
  Settings,
  LogOut,
  X,
} from "lucide-react";

// The one sidebar shared by every module of the unified frontend.
// Based on the marketing module's sidebar (links, active item, mobile drawer), plus the
// onboarding sidebar's features: the signed-in business name and the Settings / Log out links.
// The previous per-module copies are kept in archive/sidebars/.
//
// Mobile: pages that pass `onMobileClose` (and open it from their navbar's menu button) get the
// slide-over drawer. Pages that don't pass it keep an always-visible sidebar, as before.

interface SidebarProps {
  activeItem?:
    | "Dashboard"
    | "Tasks"
    | "Products and Services"
    | "Money"
    | "Marketing"
    | "Organization"
    | "Legal"
    | "Settings";
  businessName?: string;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

export default function Sidebar({
  activeItem,
  businessName = "Willow & Co.",
  mobileOpen = false,
  onMobileClose,
}: SidebarProps) {
  const pathname = usePathname();

  useEffect(() => {
    if (!mobileOpen || !onMobileClose) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onMobileClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen, onMobileClose]);

  // Determine active item based on prop or pathname
  const currentActive =
    activeItem ||
    (pathname?.startsWith("/marketing")
      ? "Marketing"
      : pathname?.startsWith("/financial-modelling") || pathname === "/money"
      ? "Money"
      : pathname?.startsWith("/prod-servs") || pathname === "/products-and-services"
      ? "Products and Services"
      : pathname?.startsWith("/legal")
      ? "Legal"
      : pathname?.startsWith("/dashboard")
      ? "Dashboard"
      : pathname?.startsWith("/settings")
      ? "Settings"
      : pathname === "/tasks"
      ? "Tasks"
      : pathname === "/organization"
      ? "Organization"
      : undefined);

  const navItems = [
    { label: "Dashboard", icon: <LayoutDashboard size={16} />, href: "/dashboard" },
    // Tasks and Organization have no module yet: they open the legal module's placeholder pages.
    { label: "Tasks", icon: <Circle size={16} />, href: "/tasks" },
    {
      label: "Products and Services",
      icon: <FileText size={16} />,
      href: "/prod-servs/view-products",
    },
    {
      label: "Money",
      icon: <Wallet size={16} />,
      href: "/financial-modelling/pricing-sales-assumptions",
    },
    {
      label: "Marketing",
      icon: <ArrowUpRight size={16} />,
      href: "/marketing",
    },
    { label: "Organization", icon: <House size={16} />, href: "/organization" },
    { label: "Legal", icon: <Check size={16} />, href: "/legal/overview" },
  ];

  const sidebarContent = (
    <aside className="flex h-full w-[260px] max-w-[82vw] flex-col justify-between overflow-y-auto border-r border-gray-200 bg-[#F4F4F2] shadow-sm select-none lg:h-screen lg:sticky lg:top-0 lg:shrink-0">
      {/* Top Section */}
      <div className="flex flex-col">
        {/* Logo + Mobile Close */}
        <div className="relative flex items-center justify-center px-6 pt-6 pb-5 lg:block lg:px-0 lg:pt-8 lg:pb-8">
          <Link href="/" onClick={onMobileClose}>
            <h1 className="text-center text-[26px] font-bold text-ob-brand-479 lg:text-[30px]">
              Nova
            </h1>
          </Link>
          {onMobileClose && (
            <button
              type="button"
              onClick={onMobileClose}
              aria-label="Close navigation menu"
              className="absolute right-4 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-xl border border-ob-accent-902 bg-white text-ob-brand-434 transition hover:bg-ob-accent-962 lg:hidden"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Current Business */}
        <div className="px-6">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-gray-500 lg:mb-4">
            Current Business
          </p>

          <div className="rounded-xl bg-ob-accent px-3 py-1.5 shadow-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-white">
                  {businessName}
                </p>
                <p className="text-sm text-green-100">
                  Business profile
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Divider above Workspace - matches financial branch exactly */}
        <div className="mx-6 my-4 border-t border-gray-200 lg:mx-8" />

        {/* Workspace */}
        <div className="px-6 lg:px-8">
          <h2 className="mb-2 text-lg font-bold text-gray-500 lg:text-xl">
            WORKSPACE
          </h2>

          <div className="space-y-1">
            {navItems.map((item) => {
              const isActive = currentActive === item.label;
              return isActive ? (
                <ActiveNavItem
                  key={item.label}
                  icon={item.icon}
                  label={item.label}
                  href={item.href}
                  onSelect={onMobileClose}
                />
              ) : (
                <NavItem
                  key={item.label}
                  icon={item.icon}
                  label={item.label}
                  href={item.href}
                  onSelect={onMobileClose}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Section - Always pinned to the bottom */}
      <div className="px-6 pb-5 pt-2 lg:px-8">
        <div className="mb-3 border-t border-gray-200" />
        <div className="space-y-1">
          {currentActive === "Settings" ? (
            <ActiveNavItem icon={<Settings size={18} />} label="Settings" href="/settings" onSelect={onMobileClose} />
          ) : (
            <NavItem icon={<Settings size={18} />} label="Settings" href="/settings" onSelect={onMobileClose} />
          )}
          <NavItem icon={<LogOut size={18} />} label="Log out" href="/logout" onSelect={onMobileClose} />
        </div>
      </div>
    </aside>
  );

  // No mobile drawer wired up by the page: always show the sidebar, on every screen size.
  if (!onMobileClose) {
    return <div className="sticky top-0 h-dvh shrink-0">{sidebarContent}</div>;
  }

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden h-dvh shrink-0 lg:sticky lg:top-0 lg:block">{sidebarContent}</div>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[150] flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#10291f]/45 backdrop-blur-xs"
            onClick={onMobileClose}
            aria-hidden="true"
          />
          <div className="relative z-10 h-dvh shadow-2xl">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}

function NavItem({
  icon,
  label,
  href,
  onSelect,
}: {
  icon: React.ReactNode;
  label: string;
  href?: string;
  onSelect?: () => void;
}) {
  const content = (
    <div
      onClick={onSelect}
      className="flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-[14px] font-medium text-ob-brand-500 transition-colors hover:bg-ob-accent-942"
    >
      {icon}
      <span>{label}</span>
    </div>
  );

  if (href && href !== "#") {
    return (
      <Link href={href} onClick={onSelect} className="block">
        {content}
      </Link>
    );
  }
  return content;
}

function ActiveNavItem({
  icon,
  label,
  href,
  onSelect,
}: {
  icon: React.ReactNode;
  label: string;
  href?: string;
  onSelect?: () => void;
}) {
  const content = (
    <div
      onClick={onSelect}
      className="relative flex items-center gap-3 overflow-hidden rounded-xl bg-ob-accent px-4 py-3 text-white shadow-lg"
    >
      <div className="absolute bottom-2 left-0 top-2 w-1 bg-ob-brand-479" />
      <div className="ml-2">{icon}</div>
      <span className="text-[14px] font-semibold">{label}</span>
    </div>
  );

  if (href && href !== "#") {
    return (
      <Link href={href} onClick={onSelect} className="block">
        {content}
      </Link>
    );
  }
  return content;
}
