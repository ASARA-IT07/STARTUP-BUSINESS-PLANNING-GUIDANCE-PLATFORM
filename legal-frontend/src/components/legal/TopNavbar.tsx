"use client";

import { Bell, Menu, User } from "lucide-react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import { BRAND_NAME } from "@/config/brand";
import { useAuth } from "@/context/AuthContext";
import { useReminders } from "@/features/deadlines/queries";
import { reminderDue } from "@/features/deadlines/rules";
import { todayIso } from "@/lib/dates";

const ROUND =
  "flex size-10 items-center justify-center rounded-full border-[1.5px] border-accent-border bg-accent text-ink shadow-[0_3px_5px_rgba(47,93,80,0.3)] transition hover:bg-accent-hover";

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

export function TopNavbar({ onMenuClick }: { onMenuClick: () => void }) {
  const toast = useToast();
  return (
    <header className="flex h-[88px] w-full shrink-0 items-center justify-between gap-3 border-b-2 border-line bg-white px-4 shadow-[0_2px_6px_rgba(47,93,80,0.08)] sm:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Open menu"
          onClick={onMenuClick}
          className="p-1 lg:hidden"
        >
          <Menu size={24} aria-hidden="true" />
        </button>
        <h1 className="text-xl font-bold tracking-tight text-heading">
          {BRAND_NAME} Legal
        </h1>
      </div>
      <div className="flex items-center gap-4">
        <button
          type="button"
          aria-label="Open user profile"
          className={ROUND}
          onClick={() => toast("Profiles belong to the account module.")}
        >
          <User size={20} aria-hidden="true" />
        </button>
        <NotificationBell />
      </div>
    </header>
  );
}
