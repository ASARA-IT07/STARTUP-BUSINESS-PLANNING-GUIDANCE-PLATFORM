"use client";

import {
  ArrowUpRight,
  Check,
  Circle,
  FileText,
  House,
  LayoutDashboard,
  LogOut,
  PenLine,
  Settings,
  ShieldCheck,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BusinessCard } from "@/components/legal/BusinessCard";
import { BRAND_NAME } from "@/config/brand";
import { useAuth } from "@/context/AuthContext";
import { useBusiness } from "@/context/BusinessContext";

const ITEM =
  "group relative flex w-full cursor-pointer items-center gap-3 rounded-xl p-3 text-left text-base";
// Hover and keyboard focus look like the current page.
const IDLE = `${ITEM} text-brand-text hover:bg-brand-soft hover:font-bold hover:text-white hover:shadow-card-hover focus-visible:bg-brand-soft focus-visible:font-bold focus-visible:text-white`;
const CURRENT = `${ITEM} bg-brand-soft font-bold text-white shadow-card-hover`;

function Accent({ always = false }: { always?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute inset-y-2 left-0 w-1 rounded-r bg-brand-text ${always ? "" : "hidden group-hover:block group-focus-visible:block"}`}
    />
  );
}

// Pages owned by teammates, and Log out until there is a real sign-in: shown for
// a familiar look, and they go nowhere.
function TeamItem({
  icon: Icon,
  label,
  note = "Not part of the Legal module",
}: {
  icon: LucideIcon;
  label: string;
  note?: string;
}) {
  return (
    <button type="button" title={note} className={IDLE}>
      <Accent />
      <Icon size={20} aria-hidden="true" />
      {label}
    </button>
  );
}

function LegalItem({
  href,
  icon: Icon,
  label,
  active,
  onNavigate,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  active: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={active ? CURRENT : IDLE}
    >
      <Accent always={active} />
      <Icon size={20} aria-hidden="true" />
      {label}
    </Link>
  );
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { hasAnyRole } = useAuth();
  const { business } = useBusiness();
  const inCurator = pathname.startsWith("/legal/curator");
  const inReview = pathname.startsWith("/legal/review");
  const inSettings = pathname.startsWith("/legal/settings");

  return (
    <div className="flex h-full flex-col bg-sidebar">
      <p className="py-7 text-center text-[34px] leading-tight font-bold text-brand">
        {BRAND_NAME}
      </p>
      {business.businessId && (
        <>
          <BusinessCard name={business.name} />
          <div className="mx-6 my-4 border-t border-edge" />
        </>
      )}
      <nav aria-label="Workspace" className="flex-1 overflow-y-auto px-5">
        <h2 className="mb-2 px-3 text-[21px] font-bold text-muted">
          WORKSPACE
        </h2>
        <div className="flex flex-col gap-1">
          <TeamItem icon={LayoutDashboard} label="Dashboard" />
          <TeamItem icon={Circle} label="Tasks" />
          <TeamItem icon={FileText} label="Products and Services" />
          <TeamItem icon={Wallet} label="Money" />
          <TeamItem icon={ArrowUpRight} label="Marketing" />
          <TeamItem icon={House} label="Organization" />
          <LegalItem
            href="/legal"
            icon={Check}
            label="Legal"
            active={!inCurator && !inReview && !inSettings}
            onNavigate={onNavigate}
          />
          {hasAnyRole(["CURATOR"]) && (
            <LegalItem
              href="/legal/curator"
              icon={PenLine}
              label="Legal curator"
              active={inCurator}
              onNavigate={onNavigate}
            />
          )}
          {hasAnyRole(["REVIEWER", "COMPLIANCE_REVIEWER"]) && (
            <LegalItem
              href="/legal/review"
              icon={ShieldCheck}
              label="Legal review"
              active={inReview}
              onNavigate={onNavigate}
            />
          )}
        </div>
      </nav>
      <div className="mx-6 border-t border-edge" />
      <div className="flex flex-col px-5 py-3">
        <LegalItem
          href="/legal/settings"
          icon={Settings}
          label="Settings"
          active={inSettings}
          onNavigate={onNavigate}
        />
        <TeamItem
          icon={LogOut}
          label="Log out"
          note="Sign-in is not connected yet"
        />
      </div>
    </div>
  );
}
