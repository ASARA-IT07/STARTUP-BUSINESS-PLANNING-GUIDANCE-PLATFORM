
"use client";

import { TopNavbar } from "@/components/layout/top-navbar";
import "./organization-header.css";

type OrganizationHeaderProps = {
  title?: string;
  search: string;
  onSearchChange: (value: string) => void;
  onMenuClick: () => void;
  isMenuOpen: boolean;
  onUnavailable: (feature: string) => void;
  searchPlaceholder?: string;
};

export function OrganizationHeader({
  title = "Organization",
  search,
  onSearchChange,
  onMenuClick,
  isMenuOpen,
  onUnavailable,
  searchPlaceholder = "Search roles, people, and equipment",
}: OrganizationHeaderProps) {
  return (
    <div className="organization-header sticky top-0 z-20">
      <TopNavbar
        title={title}
        searchPlaceholder={searchPlaceholder}
        searchValue={search}
        onSearchValueChange={onSearchChange}
        onSearch={onSearchChange}
        onMenuClick={onMenuClick}
        isMenuOpen={isMenuOpen}
        onProfileClick={() => onUnavailable("Account menu")}
        onNotificationsClick={() => onUnavailable("Notifications")}
      />
    </div>
  );
}
