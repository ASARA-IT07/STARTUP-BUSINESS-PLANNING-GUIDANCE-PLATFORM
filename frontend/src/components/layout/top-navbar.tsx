"use client";

import { Bell, Menu, UserRound, X } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { SearchInput } from "@/components/ui/search-input";
import type { ReactNode } from "react";

export type TopNavbarProps = {
  title: string;
  searchPlaceholder: string;
  searchValue: string;
  onSearchValueChange: (value: string) => void;
  onSearch: (query: string) => void;
  onProfileClick: () => void;
  onNotificationsClick: () => void;
  onMenuClick: () => void;
  isMenuOpen: boolean;
  hasUnreadNotifications?: boolean;
  notice?: string;
  isRolePanelOpen?: boolean;
  rolePanel?: ReactNode;
};

export function TopNavbar({
  title,
  searchPlaceholder,
  searchValue,
  onSearchValueChange,
  onSearch,
  onProfileClick,
  onNotificationsClick,
  onMenuClick,
  isMenuOpen,
  hasUnreadNotifications = false,
  notice,
  isRolePanelOpen = false,
  rolePanel,
}: TopNavbarProps) {
  return (
    <header className="top-navbar">
      <div className="top-navbar-title-group">
        <IconButton
          className="mobile-menu-button"
          controls="sidebar-nav"
          expanded={isMenuOpen}
          icon={isMenuOpen ? X : Menu}
          label={isMenuOpen ? "Close navigation" : "Open navigation"}
          onClick={onMenuClick}
        />
        <h1 className="top-navbar-title">{title}</h1>
      </div>

      <SearchInput
        onChange={onSearchValueChange}
        onSearch={onSearch}
        placeholder={searchPlaceholder}
        value={searchValue}
      />

      <div className="top-navbar-actions">
        <IconButton
          className="account-icon-button"
          icon={UserRound}
          label={isRolePanelOpen ? "Close role selector" : "Open role selector"}
          controls="preview-role-panel"
          expanded={isRolePanelOpen}
          onClick={onProfileClick}
        />
        <IconButton
          className="account-icon-button"
          icon={Bell}
          label={
            hasUnreadNotifications
              ? "Notifications, unread messages"
              : "Notifications"
          }
          onClick={onNotificationsClick}
        >
          {hasUnreadNotifications && (
            <span aria-hidden="true" className="notification-indicator" />
          )}
        </IconButton>
      </div>

      {rolePanel}

      <span aria-live="polite" className="top-navbar-notice" role="status">
        {notice}
      </span>
    </header>
  );
}
