"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useOrganizationData } from "./use-organization-data";
import { DEFAULT_CURRENCY } from "./organization-constants";

const tabs = [
  { label: "Overview", href: "/organization/overview" },
  { label: "Roles & Team", href: "/" },
  { label: "Equipment & Costs", href: "/organization/equipment" },
  { label: "Gap Report", href: "/organization/gap-report" },
];

type OrganizationTabsProps = {
  active: "Overview" | "Roles & Team" | "Equipment & Costs" | "Gap Report";
};

export function OrganizationTabs({ active }: OrganizationTabsProps) {
  const {
    organizations,
    organization,
    organizationId,
    selectOrganization,
    createOrganization,
    updateOrganization,
    loading,
    saving,
    error,
    refreshError,
    refresh,
    clearError,
  } = useOrganizationData();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<"create" | "edit">("create");
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY);
  const [formError, setFormError] = useState("");

  function openDialog(mode: "create" | "edit") {
    setDialogMode(mode);
    setName(mode === "edit" ? (organization?.name ?? "") : "");
    setCurrency(
      mode === "edit"
        ? (organization?.currency ?? DEFAULT_CURRENCY)
        : DEFAULT_CURRENCY,
    );
    setFormError("");
    setIsDialogOpen(true);
  }

  async function saveOrganization(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError("Enter an organization name.");
      return;
    }

    try {
      let saved: boolean;
      if (dialogMode === "edit" && organizationId !== null) {
        saved = await updateOrganization({ name: trimmedName, currency });
      } else {
        saved = await createOrganization({ name: trimmedName, currency });
      }
      if (saved) setIsDialogOpen(false);
    } catch (saveError) {
      setFormError(
        saveError instanceof Error
          ? saveError.message
          : "The organization could not be saved.",
      );
    }
  }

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
            disabled={loading || saving}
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
        <div className="flex shrink-0 items-center gap-2">
          <label className="sr-only" htmlFor="development-organization">
            Development organization selection
          </label>
          <select
            aria-label="Development-only organization selection; this is not access control"
            className="h-[34px] min-w-0 max-w-[190px] rounded-full border border-[#91af9a] bg-white px-3 text-[12px] text-[#305f49] disabled:opacity-60"
            disabled={loading || organizations.length === 0}
            id="development-organization"
            onChange={(event) => selectOrganization(Number(event.target.value))}
            value={organizationId ?? ""}
          >
            {organizations.length === 0 ? (
              <option value="">No organizations</option>
            ) : (
              organizations.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))
            )}
          </select>
          {organization && (
            <button
              className="h-[34px] rounded-full border border-[#91af9a] bg-white px-3 text-[12px] text-[#305f49] hover:bg-[#e1eee5]"
              onClick={() => openDialog("edit")}
              type="button"
            >
              Edit
            </button>
          )}
          <button
            className="h-[34px] rounded-full bg-[#4b7f5b] px-3 text-[12px] font-semibold text-white hover:bg-[#3f704f] disabled:opacity-60"
            disabled={saving}
            onClick={() => openDialog("create")}
            type="button"
          >
            Add organization
          </button>
        </div>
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
      {isDialogOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/45 p-4">
          <section
            aria-labelledby="organization-form-title"
            aria-modal="true"
            className="w-full max-w-[420px] rounded-[14px] bg-white p-5 shadow-2xl"
            role="dialog"
          >
            <h2
              className="text-lg font-bold text-[#305f49]"
              id="organization-form-title"
            >
              {dialogMode === "edit" ? "Edit organization" : "Add organization"}
            </h2>
            <p className="mt-1 text-xs text-[#61776a]">
              Organization selection is development-only and does not provide
              authentication or access control.
            </p>
            <form className="mt-4 space-y-3" onSubmit={saveOrganization}>
              <label className="block text-sm font-semibold text-[#223f30]">
                Organization name
                <input
                  autoFocus
                  className="mt-1 h-10 w-full rounded-lg border border-[#cbd7d0] px-3 font-normal outline-none focus:border-[#4b7f5b] focus:ring-1 focus:ring-[#4b7f5b]"
                  onChange={(event) => setName(event.target.value)}
                  value={name}
                />
              </label>
              <label className="block text-sm font-semibold text-[#223f30]">
                Currency code
                <input
                  className="mt-1 h-10 w-full rounded-lg border border-[#cbd7d0] px-3 font-normal uppercase outline-none focus:border-[#4b7f5b] focus:ring-1 focus:ring-[#4b7f5b]"
                  maxLength={3}
                  onChange={(event) =>
                    setCurrency(event.target.value.toUpperCase())
                  }
                  value={currency}
                />
              </label>
              {formError && (
                <p className="text-sm text-[#8b1d1d]" role="alert">
                  {formError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  className="h-10 rounded-lg border border-[#cbd7d0] px-4 text-sm text-[#305f49]"
                  disabled={saving}
                  onClick={() => setIsDialogOpen(false)}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="h-10 rounded-lg bg-[#4b7f5b] px-4 text-sm font-semibold text-white disabled:opacity-60"
                  disabled={saving}
                  type="submit"
                >
                  {saving ? "Saving…" : "Save"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
