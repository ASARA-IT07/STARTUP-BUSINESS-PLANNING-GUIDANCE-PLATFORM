"use client";

import Link from "next/link";
import { useOrganizationData } from "./use-organization-data";

const tabs = [
  { label: "Overview", href: "/organization/overview" },
  { label: "Roles & Team", href: "/organization" },
  { label: "Equipment & Costs", href: "/organization/equipment" },
  { label: "Gap Report", href: "/organization/gap-report" },
];

type OrganizationTabsProps = {
  active: "Overview" | "Roles & Team" | "Equipment & Costs" | "Gap Report";
};

export function OrganizationTabs({ active }: OrganizationTabsProps) {
  const {
    business,
    loading,
    error,
    refreshError,
    refresh,
    clearError,
  } = useOrganizationData();

  return (
    <>
      {error && (
        <div
          className="mb-3 flex items-start justify-between gap-3 rounded-lg border border-[#d9a09a] bg-[#fff4f2] px-3 py-2 text-sm text-[#8b1d1d]"
          role="alert"
        >
          <span>{error}</span>
          <button
            aria-label="Dismiss error"
            className="font-bold"
            onClick={clearError}
            type="button"
          >
            ×
          </button>
        </div>
      )}
      {refreshError && (
        <div
          className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#d9a09a] bg-[#fff4f2] px-3 py-2 text-sm text-[#8b1d1d]"
          role="alert"
        >
          <span>
            Organization data refresh failed. The displayed data may be
            outdated. {refreshError}
          </span>
          <button
            className="rounded border border-[#8b1d1d] px-3 py-1 font-semibold disabled:opacity-60"
            disabled={loading}
            onClick={() => void refresh()}
            type="button"
          >
            {loading ? "Refreshing…" : "Retry refresh"}
          </button>
        </div>
      )}
      <div className="mb-3 flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <nav
          aria-label="Organization sections"
          className="flex max-w-full gap-1.5 overflow-x-auto pb-1 [scrollbar-width:thin]"
        >
          {tabs.map((tab) => {
            const selected = tab.label === active;
            const className = `inline-flex h-[34px] shrink-0 items-center rounded-full px-3 text-[13px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4b7f5b] focus-visible:ring-offset-2 ${
              selected
                ? "bg-[#305f49] font-semibold text-white"
                : "bg-white text-[#305f49] hover:bg-[#e1eee5]"
            }`;

            return (
              <Link
                aria-current={selected ? "page" : undefined}
                className={className}
                href={tab.href}
                key={tab.label}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
        <p className="shrink-0 text-xs text-[#61776a]">
          Business: <span className="font-semibold">{business?.name ?? "Loading…"}</span>
        </p>
      </div>
      {loading && (
        <p
          aria-live="polite"
          className="mb-3 text-xs text-[#61776a]"
          role="status"
        >
          Loading organization data…
        </p>
      )}
    </>
  );
}
