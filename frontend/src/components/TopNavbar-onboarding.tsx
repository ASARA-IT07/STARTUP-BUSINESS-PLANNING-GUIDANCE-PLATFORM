// Copy of the shared TopNavbar.tsx for the onboarding module's pages (Dashboard, Settings),
// same pattern as the sidebar copies. Only difference: no search bar. Look and layout are unchanged.
import { User } from "lucide-react";

type TopNavbarProps = {
  title?: string;
  hasUnreadNotifications?: boolean;
  onProfileClick?: () => void;
  onNotificationsClick?: () => void;
  className?: string;
};

export default function TopNavbar({
  title = "Dashboard",
  hasUnreadNotifications = false,
  onProfileClick,
  onNotificationsClick,
  className = "",
}: TopNavbarProps) {
  return (
    <header
      className={`flex h-[88px] w-full shrink-0 items-center justify-between border-b-2 border-ob-accent-841 bg-white px-8 shadow-[0_2px_6px_rgba(47,93,80,0.08)] ${className}`}
    >
      <h1 className="text-xl font-bold tracking-tight text-ob-brand-457">
        {title}
      </h1>

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={onProfileClick}
          aria-label="Open user profile"
          className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-ob-accent-573 bg-ob-accent-703 text-[15px] font-bold text-ob-brand-383 shadow-[0_3px_5px_rgba(47,93,80,0.3)] transition hover:bg-ob-accent-660 focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand-486 focus-visible:ring-offset-2"
        >
          <User size={20} />
        </button>

        <button
          type="button"
          onClick={onNotificationsClick}
          aria-label={
            hasUnreadNotifications
              ? "Notifications, unread messages"
              : "Notifications"
          }
          className="relative flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-ob-accent-573 bg-ob-accent-703 text-ob-brand-383 shadow-[0_3px_5px_rgba(47,93,80,0.3)] transition hover:bg-ob-accent-660 focus:outline-none focus-visible:ring-2 focus-visible:ring-ob-brand-486 focus-visible:ring-offset-2"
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
              className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-ob-brand-486"
            />
          )}
        </button>
      </div>
    </header>
  );
}
