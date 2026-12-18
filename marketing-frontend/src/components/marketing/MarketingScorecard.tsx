"use client";

import { useMemo, useSyncExternalStore } from "react";
import { BarChart3, TrendingUp } from "lucide-react";
import type { PlanPeriod } from "@/components/marketing/MarketingPlanCalendar";

interface MarketingScorecardProps {
  period: PlanPeriod;
}

type MetricId = "reach" | "engagement" | "inquiries" | "sales";
type MetricField = "baseline" | "actual" | "target";
type MetricValues = Record<MetricId, Record<MetricField, string>>;

const EMPTY_VALUES: MetricValues = {
  reach: { baseline: "", actual: "", target: "" },
  engagement: { baseline: "", actual: "", target: "" },
  inquiries: { baseline: "", actual: "", target: "" },
  sales: { baseline: "", actual: "", target: "" },
};
const STORAGE_KEY = "asara-marketing-scorecard-v1";
const STORAGE_EVENT = "asara-marketing-scorecard-storage";
const EMPTY_SNAPSHOT = JSON.stringify(EMPTY_VALUES);

function getSnapshot() {
  if (typeof window === "undefined") return EMPTY_SNAPSHOT;
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? EMPTY_SNAPSHOT;
  } catch {
    return EMPTY_SNAPSHOT;
  }
}

function getServerSnapshot() {
  return EMPTY_SNAPSHOT;
}

function subscribe(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(STORAGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(STORAGE_EVENT, onStoreChange);
  };
}

const METRICS: { id: MetricId; label: string; detail: string }[] = [
  { id: "reach", label: "People reached", detail: "Unique viewers or people reached" },
  { id: "engagement", label: "Engagement", detail: "Replies, saves, shares or clicks" },
  { id: "inquiries", label: "Customer inquiries", detail: "Messages, calls or quote requests" },
  { id: "sales", label: "Sales or bookings", detail: "Orders, appointments or bookings" },
];

export default function MarketingScorecard({ period }: MarketingScorecardProps) {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const values = useMemo<MetricValues>(() => {
    try {
      const saved = JSON.parse(snapshot) as Partial<MetricValues>;
      return {
        reach: { ...EMPTY_VALUES.reach, ...(saved.reach ?? {}) },
        engagement: { ...EMPTY_VALUES.engagement, ...(saved.engagement ?? {}) },
        inquiries: { ...EMPTY_VALUES.inquiries, ...(saved.inquiries ?? {}) },
        sales: { ...EMPTY_VALUES.sales, ...(saved.sales ?? {}) },
      };
    } catch {
      return EMPTY_VALUES;
    }
  }, [snapshot]);

  const updateValue = (metric: MetricId, field: MetricField, value: string) => {
    const updated = { ...values, [metric]: { ...values[metric], [field]: value } };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      window.dispatchEvent(new Event(STORAGE_EVENT));
    } catch {
      // Keep the prototype interactive even if browser storage is unavailable.
    }
  };

  return (
    <section className="rounded-[22px] border border-[#e1eae3] bg-white p-5 shadow-[0_7px_22px_rgba(31,66,46,0.035)] sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#668076]">BUSINESS RESULTS</p>
          <h2 className="mt-1.5 text-[20px] font-semibold tracking-[-0.02em] text-[#203b2f]">Marketing scorecard</h2>
          <p className="mt-1 text-[12px] leading-5 text-[#7a887f]">Record actual activity and set your own target. Blank fields mean not set.</p>
        </div>
        <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#edf5ef] px-3 text-[11px] font-semibold capitalize text-[#52735d]"><TrendingUp size={13} />This {period}</span>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {METRICS.map((metric) => {
          const actual = Number(values[metric.id].actual);
          const target = Number(values[metric.id].target);
          const hasProgress = values[metric.id].actual !== "" && values[metric.id].target !== "" && target > 0;
          const progress = hasProgress ? Math.min(100, Math.max(0, Math.round((actual / target) * 100))) : 0;
          return (
            <div key={metric.id} className="rounded-2xl border border-[#e6ece7] bg-[#fbfcfb] p-4">
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-[#4d7b5c] shadow-sm"><BarChart3 size={17} /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-[#354b3d]">{metric.label}</p>
                  <p className="mt-0.5 text-[10px] text-[#859188]">{metric.detail}</p>
                </div>
                {hasProgress && <span className="text-[10px] font-semibold text-[#64816c]">{progress}%</span>}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {(["baseline", "actual", "target"] as const).map((field) => (
                  <label key={field} className="block min-w-0">
                    <span className="mb-1 block text-[9px] font-semibold uppercase tracking-[0.1em] text-[#839087]">{field === "actual" ? "Current" : field}</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      value={values[metric.id][field]}
                      onChange={(event) => updateValue(metric.id, field, event.target.value)}
                      placeholder="—"
                      aria-label={`${metric.label} ${field}`}
                      className="h-9 w-full rounded-lg border border-[#dce6de] bg-white px-2 text-[12px] text-[#33483a] outline-none transition placeholder:text-[#b4beb7] focus:border-[#78a286] focus:ring-2 focus:ring-[#dcecdf]"
                    />
                  </label>
                ))}
              </div>
              {hasProgress && <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#e7eee8]"><div className="h-full rounded-full bg-[#70a27a] transition-all" style={{ width: `${progress}%` }} /></div>}
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-[10px] leading-5 text-[#929d95]">Targets and actuals are entered by you. The progress indicator compares the current value with your target.</p>
    </section>
  );
}
