"use client";

import { Menu, User } from "lucide-react";

type TopNavbarProps = {
  title?: string;
  subtitle?: string;
  hasUnreadNotifications?: boolean;
  onProfileClick?: () => void;
  onNotificationsClick?: () => void;
  onMenuClick?: () => void;
  className?: string;
  titleClassName?: string;
  subtitleClassName?: string;
};

export default function TopNavbar({
  title = "Marketing Planning",
  subtitle,
  hasUnreadNotifications = false,
  onProfileClick,
  onNotificationsClick,
  onMenuClick,
  className = "",
  titleClassName = "",
  subtitleClassName = "",
}: TopNavbarProps) {
  return (
    <header
      className={`flex min-h-[68px] w-full shrink-0 items-center justify-between gap-3 border-b-2 border-[#c3cfbf] bg-white px-4 py-3 shadow-[0_2px_6px_rgba(47,93,80,0.08)] sm:px-6 lg:h-[88px] lg:px-8 lg:py-0 ${className}`}
    >
      <div className="flex min-w-0 items-center gap-3">
        {onMenuClick && (
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open navigation menu"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#d7e2da] bg-[#f6f9f6] text-[#2a6355] transition hover:bg-[#eaf2eb] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3f6b4a] lg:hidden"
          >
            <Menu size={20} />
          </button>
        )}
        <div className="min-w-0">
          <h1 className={`${titleClassName || "text-lg font-bold tracking-tight sm:text-xl"} truncate leading-tight text-[#2a6355]`}>
            {title}
          </h1>
          {subtitle && (
            <p className={`${subtitleClassName || "text-[12px] text-[#5f7a6d] sm:text-[13px]"} mt-0.5 truncate leading-normal`}>
              {subtitle}
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-4">
        <button
          type="button"
          onClick={onProfileClick}
          aria-label="Open user profile"
          className="flex h-9 w-9 items-center justify-center rounded-full border-[1.5px] border-[#5b8461] bg-[#8aa893] text-[15px] font-bold text-[#1f4d3f] shadow-[0_3px_5px_rgba(47,93,80,0.3)] transition hover:bg-[#7c9b86] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3f6b4a] focus-visible:ring-offset-2 sm:h-10 sm:w-10"
        >
          <User size={18} className="sm:h-5 sm:w-5" />
        </button>

        <button
          type="button"
          onClick={onNotificationsClick}
          aria-label={
            hasUnreadNotifications
              ? "Notifications, unread messages"
              : "Notifications"
          }
          className="relative flex h-9 w-9 items-center justify-center rounded-full border-[1.5px] border-[#5b8461] bg-[#8aa893] text-[#1f4d3f] shadow-[0_3px_5px_rgba(47,93,80,0.3)] transition hover:bg-[#7c9b86] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3f6b4a] focus-visible:ring-offset-2 sm:h-10 sm:w-10"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M18 8a6 6 0 00-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0" />
          </svg>
          {hasUnreadNotifications && (
            <span
              aria-hidden="true"
              className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#3f6b4a]"
            />
          )}
        </button>
      </div>
    </header>
  );
}
