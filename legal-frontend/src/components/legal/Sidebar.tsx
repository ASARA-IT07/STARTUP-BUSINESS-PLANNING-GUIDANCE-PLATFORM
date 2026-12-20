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

// Pages owned by teammates: shown for a familiar look, but not clickable here.
function TeamItem({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <span
      aria-disabled="true"
      title="Not part of the Legal module"
      className="flex items-center gap-3 rounded-xl p-3 text-base text-brand-text opacity-50"
    >
      <Icon size={20} aria-hidden="true" />
      {label}
    </span>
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
      className={
        active
          ? "relative flex items-center gap-3 rounded-xl bg-brand-soft p-3 text-base font-bold text-white shadow-card-hover"
          : "flex items-center gap-3 rounded-xl p-3 text-base text-brand-text hover:bg-tint"
      }
    >
      {active && (
        <span className="absolute inset-y-2 left-0 w-1 rounded-r bg-brand-text" />
      )}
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

  return (
    <div className="flex h-full flex-col bg-sidebar">
      <p className="py-7 text-center text-[34px] leading-tight font-bold text-brand">
        {BRAND_NAME} Legal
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
            active={!inCurator && !inReview}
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
        <TeamItem icon={Settings} label="Settings" />
        <TeamItem icon={LogOut} label="Log out" />
      </div>
    </div>
  );
}
