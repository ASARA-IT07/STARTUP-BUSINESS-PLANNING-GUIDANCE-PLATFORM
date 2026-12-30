"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  Check,
  CircleDollarSign,
  Pencil,
  Settings,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import MarketingPlanCalendar, { PlanPeriod } from "@/components/marketing/MarketingPlanCalendar";
import RecommendedMarketingChannels from "@/components/marketing/RecommendedMarketingChannels";
import RecommendedServiceProviders from "@/components/marketing/RecommendedServiceProviders";
import MarketingPerformancePanel from "@/components/marketing/MarketingPerformancePanel";
import { PROBLEM_OPTIONS } from "@/data/marketingData";
import type { ServiceProvider } from "@/types/marketing";

const ServiceProviderDirectory = dynamic(() => import("@/components/marketing/ServiceProviderDirectory"));
const ProviderProfileModal = dynamic(() => import("@/components/marketing/ProviderProfileModal"));

const planDateFormatter = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
});

interface SeePlanDashboardProps {
  onSaveSettings: () => Promise<boolean>;
  saving: boolean;
  saveError: string;
  vision: string;
  mission: string;
  ageRange: string;
  location: string;
  incomeLevel: string;
  selectedProblems: string[];
  selectedPlatforms: string[];
  monthlyBudget: number;
  onVisionChange: (value: string) => void;
  onMissionChange: (value: string) => void;
  onAgeRangeChange: (value: string) => void;
  onLocationChange: (value: string) => void;
  onIncomeLevelChange: (value: string) => void;
  onSelectedProblemsChange: (values: string[]) => void;
  onSelectedPlatformsChange: (values: string[]) => void;
  onMonthlyBudgetChange: (amount: number) => void;
}

function formatBudget(amount: number) {
  return `LKR ${amount.toLocaleString("en-LK")}`;
}

const AGE_RANGE_OPTIONS = ["18–30", "31–45", "46–60", "All ages"];
const LOCATION_OPTIONS = ["Sri Lanka", "Western Province", "Colombo District", "Island-wide Urban", "Global / Export"];
const INCOME_LEVEL_OPTIONS = ["Any", "Low to Middle", "Middle income", "Upper middle / High"];
const PLATFORM_OPTIONS = ["Facebook", "Instagram", "TikTok", "YouTube", "Google Search", "WhatsApp"];

function toggleSelection(values: string[], value: string) {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#668076]">{children}</p>;
}

export default function SeePlanDashboard({
  onSaveSettings,
  saving,
  saveError,
  vision,
  mission,
  ageRange,
  location,
  incomeLevel,
  selectedProblems,
  selectedPlatforms,
  monthlyBudget,
  onVisionChange,
  onMissionChange,
  onAgeRangeChange,
  onLocationChange,
  onIncomeLevelChange,
  onSelectedProblemsChange,
  onSelectedPlatformsChange,
  onMonthlyBudgetChange,
}: SeePlanDashboardProps) {
  const budgetTier = monthlyBudget >= 100_000 ? "Expanded" : monthlyBudget >= 25_000 ? "Growing" : "Starter";
  const [planPeriod, setPlanPeriod] = useState<PlanPeriod>("week");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<"vision" | "target" | "budget">("vision");
  const [editingSettings, setEditingSettings] = useState(false);
  const [providersOpen, setProvidersOpen] = useState(false);
  const [activeProvider, setActiveProvider] = useState<ServiceProvider | null>(null);
  const dateLabel = planDateFormatter.format(new Date());

  const closeSettings = () => {
    setSettingsOpen(false);
    setEditingSettings(false);
  };

  const closeProviders = () => {
    setProvidersOpen(false);
    setActiveProvider(null);
  };

  useEffect(() => {
    if (!providersOpen || activeProvider) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeProviders();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [providersOpen, activeProvider]);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-[#f4f7f3] text-[#20362d]">
      <header className="border-b border-[#e2eae4] bg-[#f4f7f3]">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-4 md:px-8 md:py-6">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-[#617067] sm:text-[15px]">{dateLabel}</p>
            <h1 className="mt-1 truncate text-[26px] font-semibold leading-tight tracking-[-0.04em] text-[#15201a] sm:mt-1.5 sm:text-[34px] md:text-[42px]">Good afternoon, User</h1>
          </div>
          <button type="button" onClick={() => setSettingsOpen(true)} aria-label="Open plan settings" title="Plan settings" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d7e2da] bg-white text-[#355a48] transition hover:border-[#aac7b4] hover:bg-[#f0f6f1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f]"><Settings size={17} /></button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] space-y-5 px-3 py-4 sm:px-4 md:space-y-7 md:px-8 md:py-8">
        <MarketingPerformancePanel
          monthlyBudget={monthlyBudget}
          preferredChannels={selectedPlatforms}
        />

        <MarketingPlanCalendar
          period={planPeriod}
          onPeriodChange={setPlanPeriod}
          monthlyBudget={monthlyBudget}
          preferredChannels={selectedPlatforms}
        />

        <div className="grid items-stretch gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(300px,0.85fr)]">
          <RecommendedMarketingChannels monthlyBudget={monthlyBudget} selectedChannels={selectedPlatforms} />
          <RecommendedServiceProviders
            location={location}
            selectedProblems={selectedProblems}
            selectedPlatforms={selectedPlatforms}
            onBrowseProviders={() => setProvidersOpen(true)}
          />
        </div>

        <p className="pb-3 text-center text-[10px] leading-5 text-[#929d95]">Suggested actions are starting points; targets and actual results are entered by you.</p>
      </main>

      {settingsOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#10291f]/55 p-3 backdrop-blur-sm sm:p-6"
          onClick={closeSettings}
          onKeyDown={(event) => {
            if (event.key === "Escape") closeSettings();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="plan-settings-title"
            className="flex h-[min(740px,calc(100dvh-24px))] w-full max-w-[920px] flex-col overflow-hidden rounded-[24px] border border-[#dce7de] bg-white shadow-[0_24px_80px_rgba(12,35,25,0.28)] sm:h-[min(740px,calc(100dvh-48px))]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#e7eee8] px-5 py-4 sm:px-7 sm:py-5">
              <div>
                <SectionLabel>Marketing plan</SectionLabel>
                <h2 id="plan-settings-title" className="mt-1 text-[20px] font-semibold tracking-[-0.02em] text-[#203c30]">Plan settings</h2>
                <p className="mt-1 text-[13px] text-[#708077]">Review the business details used to shape your plan.</p>
              </div>
              <button type="button" onClick={closeSettings} aria-label="Close plan settings" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#dce7de] text-[#51665a] transition hover:bg-[#f2f7f3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f]"><X size={17} /></button>
            </div>

            <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] sm:grid-rows-1 sm:grid-cols-[220px_minmax(0,1fr)]">
              <nav aria-label="Plan settings sections" className="flex gap-2 overflow-x-auto border-b border-[#e7eee8] p-3 sm:flex-col sm:border-b-0 sm:border-r sm:p-4">
                {[
                  { id: "vision", label: "Vision & mission", icon: <Sparkles size={16} /> },
                  { id: "target", label: "Target profile", icon: <Target size={16} /> },
                  { id: "budget", label: "Budget", icon: <CircleDollarSign size={16} /> },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={settingsTab === tab.id}
                    onClick={() => {
                      setSettingsTab(tab.id as "vision" | "target" | "budget");
                      setEditingSettings(false);
                    }}
                    className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl px-3 text-left text-[13px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] sm:w-full ${settingsTab === tab.id ? "bg-[#eaf3eb] text-[#28583f]" : "text-[#68796e] hover:bg-[#f5f8f5] hover:text-[#355a48]"}`}
                  >
                    {tab.icon}<span>{tab.label}</span>
                  </button>
                ))}
              </nav>

              <div className="min-h-0 overflow-y-auto p-5 sm:p-7">
                {settingsTab === "vision" && (
                  <div>
                    <div className="flex items-start justify-between gap-4">
                      <div><SectionLabel>Business direction</SectionLabel><h3 className="mt-1 text-[18px] font-semibold text-[#243d31]">Vision & mission</h3></div>
                      <button type="button" onClick={() => setEditingSettings((editing) => !editing)} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#d7e2da] bg-white px-3 text-[12px] font-semibold text-[#355a48] transition hover:bg-[#f0f6f1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f]">{editingSettings ? <><Check size={14} />Done</> : <><Pencil size={13} />Edit</>}</button>
                    </div>
                    <div className="mt-5 space-y-3">
                      <div className="rounded-2xl border border-[#e1eae3] bg-[#f8faf7] p-4">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.13em] text-[#819087]">Vision</p>
                        {editingSettings ? <textarea aria-label="Business vision" maxLength={500} rows={3} value={vision} onChange={(event) => onVisionChange(event.target.value)} className="mt-2 w-full resize-y rounded-xl border border-[#cbd7d0] bg-white p-3 text-[14px] leading-6 text-[#465c4e] outline-none transition focus:border-[#2f6b4f] focus:ring-2 focus:ring-[#dcecdf]" /> : <p className="mt-2 whitespace-pre-wrap text-[14px] leading-6 text-[#465c4e]">{vision || "Not provided"}</p>}
                      </div>
                      <div className="rounded-2xl border border-[#e1eae3] bg-[#f8faf7] p-4">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.13em] text-[#819087]">Mission</p>
                        {editingSettings ? <textarea aria-label="Business mission" maxLength={500} rows={3} value={mission} onChange={(event) => onMissionChange(event.target.value)} className="mt-2 w-full resize-y rounded-xl border border-[#cbd7d0] bg-white p-3 text-[14px] leading-6 text-[#465c4e] outline-none transition focus:border-[#2f6b4f] focus:ring-2 focus:ring-[#dcecdf]" /> : <p className="mt-2 whitespace-pre-wrap text-[14px] leading-6 text-[#465c4e]">{mission || "Not provided"}</p>}
                      </div>
                    </div>
                  </div>
                )}

                {settingsTab === "target" && (
                  <div>
                    <div className="flex items-start justify-between gap-4">
                      <div><SectionLabel>Audience details</SectionLabel><h3 className="mt-1 text-[18px] font-semibold text-[#243d31]">Target profile</h3></div>
                      <button type="button" onClick={() => setEditingSettings((editing) => !editing)} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#d7e2da] bg-white px-3 text-[12px] font-semibold text-[#355a48] transition hover:bg-[#f0f6f1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f]">{editingSettings ? <><Check size={14} />Done</> : <><Pencil size={13} />Edit</>}</button>
                    </div>
                    {editingSettings ? (
                      <div className="mt-5 space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                          {[
                            { label: "Age range", value: ageRange, onChange: onAgeRangeChange, options: AGE_RANGE_OPTIONS },
                            { label: "Location", value: location, onChange: onLocationChange, options: LOCATION_OPTIONS },
                            { label: "Income level", value: incomeLevel, onChange: onIncomeLevelChange, options: INCOME_LEVEL_OPTIONS },
                          ].map((field) => (
                            <label key={field.label} className="block">
                              <span className="mb-1.5 block text-[12px] font-medium text-[#52665a]">{field.label}</span>
                              <select value={field.value} onChange={(event) => field.onChange(event.target.value)} className="h-10 w-full rounded-xl border border-[#cbd7d0] bg-white px-3 text-[13px] text-[#35483c] outline-none focus:border-[#2f6b4f] focus:ring-2 focus:ring-[#dcecdf]">
                                <option value="">Choose {field.label.toLowerCase()}</option>
                                {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
                              </select>
                            </label>
                          ))}
                        </div>
                        <div className="rounded-2xl border border-[#e1eae3] bg-[#f8faf7] p-4">
                          <p className="mb-3 text-[12px] font-semibold text-[#52665a]">Customer needs</p>
                          <div className="flex flex-wrap gap-2">
                            {PROBLEM_OPTIONS.map((problem) => {
                              const isSelected = selectedProblems.includes(problem);
                              return <button key={problem} type="button" aria-pressed={isSelected} onClick={() => onSelectedProblemsChange(toggleSelection(selectedProblems, problem))} className={`rounded-full border px-3 py-1.5 text-[12px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] ${isSelected ? "border-[#2f6b4f] bg-[#edf6ef] text-[#285c43]" : "border-[#d5e0d7] bg-white text-[#56655c] hover:border-[#9cb9a4]"}`}>{problem}</button>;
                            })}
                          </div>
                        </div>
                        <div className="rounded-2xl border border-[#e1eae3] bg-[#f8faf7] p-4">
                          <p className="mb-3 text-[12px] font-semibold text-[#52665a]">Where they spend time</p>
                          <div className="flex flex-wrap gap-2">
                            {PLATFORM_OPTIONS.map((platform) => {
                              const isSelected = selectedPlatforms.includes(platform);
                              return <button key={platform} type="button" aria-pressed={isSelected} onClick={() => onSelectedPlatformsChange(toggleSelection(selectedPlatforms, platform))} className={`rounded-full border px-3 py-1.5 text-[12px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] ${isSelected ? "border-[#2f6b4f] bg-[#edf6ef] text-[#285c43]" : "border-[#d5e0d7] bg-white text-[#56655c] hover:border-[#9cb9a4]"}`}>{platform}</button>;
                            })}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-5 grid gap-3 sm:grid-cols-2">
                        {[
                          { label: "Age range", value: ageRange || "Not specified" },
                          { label: "Location", value: location || "Not specified" },
                          { label: "Income level", value: incomeLevel || "Not specified" },
                          { label: "Customer needs", value: selectedProblems.length ? selectedProblems.join(", ") : "Not specified" },
                          { label: "Where they spend time", value: selectedPlatforms.length ? selectedPlatforms.join(", ") : "Not specified", wide: true },
                        ].map((item) => (
                          <div key={item.label} className={`rounded-2xl border border-[#e1eae3] bg-[#f8faf7] p-4 ${item.wide ? "sm:col-span-2" : ""}`}>
                            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#819087]">{item.label}</p>
                            <p className="mt-2 text-[14px] leading-6 text-[#465c4e]">{item.value}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {settingsTab === "budget" && (
                  <div>
                    <div className="flex items-start justify-between gap-4">
                      <div><SectionLabel>Monthly investment</SectionLabel><h3 className="mt-1 text-[18px] font-semibold text-[#243d31]">Marketing budget</h3></div>
                      <button type="button" onClick={() => setEditingSettings((editing) => !editing)} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#d7e2da] bg-white px-3 text-[12px] font-semibold text-[#355a48] transition hover:bg-[#f0f6f1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f]">{editingSettings ? <><Check size={14} />Done</> : <><Pencil size={13} />Edit</>}</button>
                    </div>
                    {editingSettings ? (
                      <div className="mt-5 rounded-2xl border border-[#e1eae3] bg-[#f8faf7] p-5 sm:p-6">
                        <label htmlFor="settings-budget-slider" className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#71877a]">Monthly budget</label>
                        <p className="mt-2 text-[28px] font-semibold tracking-[-0.03em] text-[#234b37]">{formatBudget(monthlyBudget)}</p>
                        <input id="settings-budget-slider" type="range" min={10_000} max={150_000} step={5_000} value={monthlyBudget} onChange={(event) => onMonthlyBudgetChange(Number(event.target.value))} aria-valuetext={`${formatBudget(monthlyBudget)} per month, ${budgetTier} band`} className="mt-5 h-3 w-full cursor-pointer appearance-none rounded-full bg-[#dbe7dc] accent-[#2f6b4f] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#d7ead8]" />
                        <div className="relative mt-2 h-5 text-[11px] font-medium text-[#78877e]">
                          <span className="absolute left-0">LKR 10,000</span>
                          <span className="absolute -translate-x-1/2" style={{ left: `${((80_000 - 10_000) / (150_000 - 10_000)) * 100}%` }}>LKR 80,000</span>
                          <span className="absolute right-0">LKR 150,000</span>
                        </div>
                        <div className="mt-4 grid grid-cols-3 gap-2" aria-label={`Selected budget band: ${budgetTier}`}>
                          {([
                            { label: "Low", range: "LKR 10,000–24,999", active: monthlyBudget < 25_000 },
                            { label: "Medium", range: "LKR 25,000–99,999", active: monthlyBudget >= 25_000 && monthlyBudget < 100_000 },
                            { label: "High", range: "LKR 100,000–150,000", active: monthlyBudget >= 100_000 },
                          ] as const).map(({ label, range, active }) => (
                            <div key={label} className={`rounded-xl border px-3.5 py-2 text-center transition-all ${active ? "border-[#2f6b4f] bg-[#edf6ef] ring-2 ring-[#2f6b4f]/15 shadow-sm" : "border-[#e0e8e1] bg-white/55 opacity-55"}`} aria-current={active ? "true" : undefined}>
                              <span className="text-[12px] font-semibold text-[#294638]">{label}</span>
                              <p className="mt-1 text-[11px] text-[#75847b]">{range}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="mt-5 rounded-2xl bg-[#153f32] p-5 text-white sm:p-6">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#c6dacf]">Available each month</p>
                          <p className="mt-2 text-[30px] font-semibold tracking-[-0.03em]">{formatBudget(monthlyBudget)}</p>
                          <p className="mt-2 inline-flex rounded-full border border-white/15 bg-white/[0.08] px-3 py-1 text-[12px] font-medium text-[#d8e8dd]">{budgetTier} budget range</p>
                        </div>
                        <p className="mt-4 text-[13px] leading-6 text-[#708077]">This monthly limit is used to keep suggested marketing actions aligned with what your business can afford.</p>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
            <footer className="flex shrink-0 flex-wrap items-center justify-end gap-3 border-t border-[#e7eee8] px-5 py-4">
              {saveError && <p role="alert" className="text-sm text-red-700">{saveError}</p>}
              <button type="button" disabled={saving} onClick={async () => {
                if (await onSaveSettings()) closeSettings();
              }} className="rounded-xl bg-[#2f6b4f] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                {saving ? "Saving…" : "Save settings"}
              </button>
            </footer>
          </section>
        </div>
      )}

      {providersOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-[#10291f]/55 p-2 backdrop-blur-sm sm:p-5"
          onClick={closeProviders}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="browse-providers-title"
            className="flex h-[min(760px,calc(100dvh-16px))] w-full max-w-[1040px] flex-col overflow-hidden rounded-[24px] border border-[#dce7de] bg-white shadow-[0_24px_80px_rgba(12,35,25,0.28)] sm:h-[min(760px,calc(100dvh-40px))]"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[#e8eee9] bg-[linear-gradient(110deg,#f8fbf8,#ffffff)] px-5 py-4 sm:px-7 sm:py-5">
              <div>
                <SectionLabel>Marketing directory</SectionLabel>
                <h2 id="browse-providers-title" className="mt-1 text-[20px] font-semibold tracking-[-0.02em] text-[#203c30]">Browse service providers</h2>
                <p className="mt-1 text-[13px] text-[#708077]">Explore local agencies and specialists to support your marketing plan.</p>
              </div>
              <button type="button" onClick={closeProviders} aria-label="Close service provider directory" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#dce7de] bg-white text-[#51665a] transition hover:bg-[#f2f7f3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] cursor-pointer"><X size={17} /></button>
            </header>

            <ServiceProviderDirectory onSelectProvider={setActiveProvider} />
          </section>
        </div>
      )}

      {activeProvider && (
        <ProviderProfileModal provider={activeProvider} onClose={() => setActiveProvider(null)} />
      )}
    </div>
  );
}
