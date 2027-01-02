"use client";

import { Bell, Menu, User } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useToast } from "@/legal/components/ui/Toast";
import { useAuth } from "@/legal/context/AuthContext";
import { useReminders } from "@/legal/features/deadlines/queries";
import { reminderDue } from "@/legal/features/deadlines/rules";
import { todayIso } from "@/legal/lib/dates";

const ROUND =
  "flex size-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-accent-border bg-accent text-ink shadow-round transition hover:bg-accent-hover";

// Reminders are the owner's, so other roles see no count.
function NotificationBell() {
  const router = useRouter();
  const toast = useToast();
  const { hasAnyRole } = useAuth();
  const reminders = useReminders();
  const owner = hasAnyRole(["OWNER"]);
  const due = owner
    ? (reminders.data?.filter((r) => reminderDue.now(r, todayIso())).length ??
      0)
    : 0;

  return (
    <button
      type="button"
      aria-label={due ? `Notifications: ${due} due` : "Notifications"}
      className={`${ROUND} relative`}
      onClick={() => {
        if (due) router.push("/legal/deadlines");
        else toast("No reminders due.");
      }}
    >
      <Bell size={18} aria-hidden="true" />
      {due > 0 && (
        <span
          aria-hidden="true"
          className="absolute -top-1 -right-1 rounded-full bg-danger px-1.5 text-xs font-bold text-white"
        >
          {due}
        </span>
      )}
    </button>
  );
}

// The same bar as the other modules: title, profile, notifications.
// The area the page belongs to; the page itself has its own heading.
function areaTitle(pathname: string): [string, string] {
  if (pathname.startsWith("/legal/curator"))
    return ["Content curation", "Prepare sources and templates"];
  if (pathname.startsWith("/legal/review"))
    return ["Administration", "Check and publish"];
  return ["Legal", "Documentation and compliance"];
}

export function TopNavbar({ onMenuClick }: { onMenuClick: () => void }) {
  const [title, subtitle] = areaTitle(usePathname());
  return (
    <header className="flex h-[88px] w-full shrink-0 items-center justify-between gap-3 border-b-2 border-line bg-card px-4 sm:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Open menu"
          onClick={onMenuClick}
          className="p-1 lg:hidden"
        >
          <Menu size={24} aria-hidden="true" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-heading">{title}</h1>
          <p className="hidden text-xs text-muted sm:block">{subtitle}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 sm:gap-4">
        {/* The team's own profile and account page. */}
        <Link href="/settings" aria-label="Open user profile" className={ROUND}>
          <User size={20} aria-hidden="true" />
        </Link>
        <NotificationBell />
      </div>
    </header>
  );
}
