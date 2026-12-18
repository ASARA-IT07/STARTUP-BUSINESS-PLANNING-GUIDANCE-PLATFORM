"use client";

import React, { useEffect, useState } from "react";
import { ChevronDown, MapPin, Search } from "lucide-react";
import { ServiceProvider } from "@/types/marketing";
import { SERVICE_PROVIDERS } from "@/data/marketingData";
import { fetchServiceProviders } from "@/lib/marketingApi";

interface ServiceProviderDirectoryProps {
  onSelectProvider: (provider: ServiceProvider) => void;
}

const CATEGORY_OPTIONS = [
  "Any category",
  "Graphic design",
  "Content",
  "Web development",
  "Service",
];

const BUSINESS_TYPE_OPTIONS = ["Any", "Products", "Services"];

export default function ServiceProviderDirectory({
  onSelectProvider,
}: ServiceProviderDirectoryProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Any category");
  const [selectedBizType, setSelectedBizType] = useState("Any");
  const [remoteProviders, setRemoteProviders] = useState<ServiceProvider[] | null>(null);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      const result = await fetchServiceProviders({
        search: searchQuery,
        category: selectedCategory,
        businessType: selectedBizType,
      });
      if (active) {
        setRemoteProviders(result ? result.providers : null);
      }
    }, 150);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searchQuery, selectedCategory, selectedBizType]);

  const localFilteredProviders = SERVICE_PROVIDERS.filter((provider) => {
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !query ||
      provider.name.toLowerCase().includes(query) ||
      provider.tagline.toLowerCase().includes(query) ||
      provider.about.toLowerCase().includes(query) ||
      provider.categories.some((c) => c.toLowerCase().includes(query));

    const matchesCategory =
      selectedCategory === "Any category" ||
      provider.categories.includes(selectedCategory);

    const matchesBizType =
      selectedBizType === "Any" ||
      provider.businessTypes.includes(selectedBizType);

    return matchesSearch && matchesCategory && matchesBizType;
  });

  const filteredProviders = remoteProviders ?? localFilteredProviders;

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    selectedCategory !== "Any category" ||
    selectedBizType !== "Any";

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedCategory("Any category");
    setSelectedBizType("Any");
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white">
      {/* Search & Filter Controls */}
      <div className="shrink-0 border-b border-[#e8eee9] bg-[#f8faf8] px-5 py-4 sm:px-7">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)_minmax(0,0.8fr)]">
          <div>
            <label
              htmlFor="provider-directory-search"
              className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.13em] text-[#668076]"
            >
              Search
            </label>
            <div className="relative">
              <Search
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#77867c]"
              />
              <input
                id="provider-directory-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by agency, skill, or service…"
                className="h-10 w-full rounded-xl border border-[#cbd7d0] bg-white pl-10 pr-3 text-[13px] text-[#35483c] placeholder-[#89978e] outline-none transition focus:border-[#2f6b4f] focus:ring-2 focus:ring-[#dcecdf]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="provider-directory-category"
              className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.13em] text-[#668076]"
            >
              Category
            </label>
            <div className="relative">
              <select
                id="provider-directory-category"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="h-10 w-full appearance-none rounded-xl border border-[#cbd7d0] bg-white px-3.5 pr-9 text-[13px] text-[#35483c] outline-none transition focus:border-[#2f6b4f] focus:ring-2 focus:ring-[#dcecdf]"
              >
                {CATEGORY_OPTIONS.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#77867c]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="provider-directory-business-type"
              className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.13em] text-[#668076]"
            >
              Business type
            </label>
            <div className="relative">
              <select
                id="provider-directory-business-type"
                value={selectedBizType}
                onChange={(e) => setSelectedBizType(e.target.value)}
                className="h-10 w-full appearance-none rounded-xl border border-[#cbd7d0] bg-white px-3.5 pr-9 text-[13px] text-[#35483c] outline-none transition focus:border-[#2f6b4f] focus:ring-2 focus:ring-[#dcecdf]"
              >
                {BUSINESS_TYPE_OPTIONS.map((bizType) => (
                  <option key={bizType} value={bizType}>
                    {bizType}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#77867c]"
              />
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#708077]">
          <span className="inline-flex items-center rounded-full bg-[#edf5ef] px-2.5 py-1 text-[11px] font-semibold text-[#41614c]">
            Showing {filteredProviders.length} of {SERVICE_PROVIDERS.length} providers
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-[12px] font-semibold text-[#2f6b4f] transition hover:text-[#24563f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Spacious Provider Cards Grid */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-7">
        {filteredProviders.length === 0 ? (
          <div className="flex h-full min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#dce7de] bg-[#f8faf8] p-8 text-center">
            <p className="text-[14px] font-semibold text-[#203c30]">
              No matching service providers
            </p>
            <p className="mt-1 text-[12px] text-[#708077]">
              Try adjusting your search query or clearing the category filters.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 inline-flex h-9 items-center rounded-xl border border-[#d7e2da] bg-white px-4 text-[12px] font-semibold text-[#355a48] transition hover:bg-[#f0f6f1] cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredProviders.map((provider) => (
              <article
                key={provider.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[#e1eae3] bg-[#fbfcfb] p-4 transition hover:border-[#b9d3be] hover:bg-white hover:shadow-[0_10px_28px_rgba(31,66,46,0.06)] sm:p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[13px] font-bold text-white shadow-sm"
                        style={{ backgroundColor: provider.logoBg }}
                        aria-hidden="true"
                      >
                        {provider.initials}
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-[15px] font-semibold text-[#203c30]">
                          {provider.name}
                        </h3>
                        <p className="mt-0.5 truncate text-[12px] text-[#708077]">
                          {provider.tagline}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectProvider(provider)}
                      className="h-9 shrink-0 rounded-xl border border-[#d5e2d8] bg-white px-3.5 text-[12px] font-semibold text-[#355a48] transition hover:border-[#2f6b4f] hover:bg-[#2f6b4f] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] cursor-pointer"
                    >
                      View
                    </button>
                  </div>

                  <p className="mt-3 line-clamp-2 text-[12px] leading-5 text-[#52665a]">
                    {provider.about}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#edf1ed] pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {provider.categories.slice(0, 3).map((cat) => (
                      <span
                        key={cat}
                        className="rounded-full bg-[#edf5ef] px-2.5 py-1 text-[10px] font-semibold text-[#41614c]"
                      >
                        {cat}
                      </span>
                    ))}
                  </div>
                  <span className="flex items-center gap-1 text-[11px] text-[#78877e]">
                    <MapPin size={12} className="shrink-0 text-[#5f7a6d]" />
                    {provider.contacts.location}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Footer note */}
      <div className="shrink-0 border-t border-[#edf1ed] bg-[#fbfcfb] px-5 py-3 text-[11px] text-[#728178] sm:px-7">
        Filters match providers by business type and service category. Select any provider to inspect services and contact details.
      </div>
    </div>
  );
}
