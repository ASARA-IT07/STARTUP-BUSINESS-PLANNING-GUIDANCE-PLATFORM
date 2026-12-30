"use client";

import Link from "next/link";
import {
  ArrowRightFromLine,
  Settings,
  X,
} from "lucide-react";
import {
  getActiveWorkspaceHref,
  workspaceNavigationItems,
} from "@/lib/navigation";
import { BusinessCard } from "@/components/ui/business-card";
import { NavigationItem } from "@/components/ui/navigation-item";

type AppSidebarProps = {
  activePath: string;
  isOpen: boolean;
  onClose: () => void;
  onUnavailable: (feature: string) => void;
};

export function AppSidebar({
  activePath,
  isOpen,
  onClose,
  onUnavailable,
}: AppSidebarProps) {
  return (
    <>
      <button
        aria-label="Close navigation backdrop"
        className={`sidebar-backdrop${isOpen ? " is-visible" : ""}`}
        onClick={onClose}
        tabIndex={isOpen ? 0 : -1}
        type="button"
      />

      <aside
        aria-label="Main navigation"
        className={`app-sidebar${isOpen ? " is-open" : ""}`}
        id="sidebar-nav"
      >
        <div className="sidebar-brand">
          <Link
            aria-label="ASARA Legal overview"
            className="brand-name"
            href="/legal/overview"
            onClick={onClose}
          >
            ASARA
          </Link>
          <button
            aria-label="Close navigation"
            className="sidebar-close-button"
            onClick={onClose}
            type="button"
          >
            <X aria-hidden="true" size={20} />
          </button>
        </div>

        <section aria-labelledby="current-business-heading" className="business-section">
          <h2 className="sidebar-section-heading" id="current-business-heading">
            Current Business
          </h2>
          <BusinessCard businessName={null} />
        </section>

        <div aria-hidden="true" className="sidebar-divider" />

        <nav aria-label="Workspace" className="workspace-navigation">
          <h2 className="sidebar-section-heading">Workspace</h2>
          <div className="navigation-list">
            {workspaceNavigationItems.map(({ href, label, icon }) => (
              <NavigationItem
                href={href}
                icon={icon}
                isActive={getActiveWorkspaceHref(activePath) === href}
                key={href}
                label={label}
                onNavigate={onClose}
              />
            ))}
          </div>
        </nav>

        <div className="sidebar-bottom">
          <button
            className="sidebar-utility-item"
            onClick={() => onUnavailable("Settings")}
            type="button"
          >
            <Settings aria-hidden="true" size={18} />
            <span>Settings</span>
          </button>
          <button
            className="sidebar-utility-item"
            onClick={() => onUnavailable("Sign out")}
            type="button"
          >
            <ArrowRightFromLine aria-hidden="true" size={18} />
            <span>Log out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
