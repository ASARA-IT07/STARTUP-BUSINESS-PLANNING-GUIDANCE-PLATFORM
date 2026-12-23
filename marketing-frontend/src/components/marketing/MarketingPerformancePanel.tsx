"use client";

import React, { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import { BarChart3, Pencil, X } from "lucide-react";
import {
  ACTION_PLAN_CHANGE_EVENT,
  ACTION_PLAN_STORAGE_KEY,
  ALLOCATED_BUDGET_STORAGE_KEY,
  ALLOCATIONS_STORAGE_KEY,
  ALLOCATION_CHANGE_EVENT,
  CHANNEL_META,
  CHANNEL_MIX_STORAGE_KEY,
  formatLkr,
  getCompletedTasksSpendFromRaw,
  getSortedTierChannels,
  parseActionPlanTasks,
  readStoredChannelAllocations,
} from "@/lib/marketingBudget";

const CHANNELS = [
  { id: "Facebook", name: "Facebook", color: "#1877F2", mark: "f", ink: "#ffffff" },
  { id: "Instagram", name: "Instagram", color: "#C13584", mark: "◎", ink: "#ffffff" },
  { id: "TikTok", name: "TikTok", color: "#252525", mark: "♪", ink: "#ffffff" },
  { id: "YouTube", name: "YouTube", color: "#E53935", mark: "▶", ink: "#ffffff" },
  { id: "Google Search", name: "Google Search", color: "#4285F4", mark: "G", ink: "#ffffff" },
  { id: "WhatsApp", name: "WhatsApp", color: "#1C9C69", mark: "◉", ink: "#ffffff" },
] as const;

type ChannelId = (typeof CHANNELS)[number]["id"];
type ChartPeriod = "7D" | "30D" | "1Y";
type EngagementEntry = { date: string; channel: ChannelId; people: number };
type LegacyAllocations = Record<ChannelId, number>;

const ENGAGEMENT_STORAGE_KEY = "asara-marketing-engagement-v1";
const ENGAGEMENT_CHANGE_EVENT = "asara-marketing-engagement-change";
const memorySnapshots = new Map<string, string>();
const DEFAULT_ALLOCATIONS: LegacyAllocations = {
  Facebook: 0,
  Instagram: 0,
  TikTok: 0,
  YouTube: 0,
  "Google Search": 0,
  WhatsApp: 0,
};

function isChannel(value: unknown): value is ChannelId {
  return typeof value === "string" && CHANNELS.some((channel) => channel.id === value);
}

function getTodayKey() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function getStoredSnapshot(key: string, fallback: string) {
  if (typeof window === "undefined") return fallback;
  try {
    return memorySnapshots.get(key) ?? window.localStorage.getItem(key) ?? fallback;
  } catch {
    return memorySnapshots.get(key) ?? fallback;
  }
}

function subscribeToStorage(onChange: () => void, eventName: string) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", onChange);
  window.addEventListener(eventName, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(eventName, onChange);
  };
}

function parseEngagementEntries(snapshot: string): EngagementEntry[] {
  try {
    const parsed: unknown = JSON.parse(snapshot);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is EngagementEntry =>
      item &&
      typeof item === "object" &&
      typeof item.date === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
      isChannel(item.channel) &&
      typeof item.people === "number" &&
      Number.isFinite(item.people) &&
      item.people >= 0
    );
  } catch {
    return [];
  }
}

function parseLegacyAllocations(snapshot: string): LegacyAllocations {
  try {
    const parsed: unknown = JSON.parse(snapshot);
    if (!parsed || typeof parsed !== "object") return DEFAULT_ALLOCATIONS;
    const values = parsed as Record<string, unknown>;
    return Object.fromEntries(
      CHANNELS.map(({ id }) => [
        id,
        typeof values[id] === "number" && Number.isFinite(values[id]) ? Math.max(0, values[id]) : 0,
      ])
    ) as LegacyAllocations;
  } catch {
    return DEFAULT_ALLOCATIONS;
  }
}

function getLegacyAllocationTotal() {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(ALLOCATIONS_STORAGE_KEY);
    if (!raw) return 0;
    return Object.values(parseLegacyAllocations(raw)).reduce((sum, amount) => sum + amount, 0);
  } catch {
    return 0;
  }
}

const getEngagementSnapshot = () => getStoredSnapshot(ENGAGEMENT_STORAGE_KEY, "[]");
const getServerEngagementSnapshot = () => "[]";
const subscribeEngagement = (onChange: () => void) => subscribeToStorage(onChange, ENGAGEMENT_CHANGE_EVENT);
const getAllocatedBudgetSnapshot = () => {
  const stored = getStoredSnapshot(ALLOCATED_BUDGET_STORAGE_KEY, "");
  if (stored !== "") return stored;
  const legacyTotal = getLegacyAllocationTotal();
  return legacyTotal > 0 ? String(legacyTotal) : "";
};
const getServerAllocatedBudgetSnapshot = () => "";
const subscribeAllocatedBudget = (onChange: () => void) => subscribeToStorage(onChange, ALLOCATION_CHANGE_EVENT);
const getActionPlanSnapshot = () => getStoredSnapshot(ACTION_PLAN_STORAGE_KEY, "[]");
const getServerActionPlanSnapshot = () => "[]";
const subscribeActionPlan = (onChange: () => void) => subscribeToStorage(onChange, ACTION_PLAN_CHANGE_EVENT);
const getChannelMixSnapshot = () => getStoredSnapshot(CHANNEL_MIX_STORAGE_KEY, "");
const getServerChannelMixSnapshot = () => "";

function writeLocalSnapshot(key: string, value: string, eventName: string) {
  try {
    window.localStorage.setItem(key, value);
    memorySnapshots.delete(key);
  } catch {
    memorySnapshots.set(key, value);
  }
  window.dispatchEvent(new Event(eventName));
}

function makeBuckets(period: ChartPeriod) {
  const now = new Date();
  const buckets: { key: string; label: string }[] = [];
  if (period === "1Y") {
    for (let offset = 11; offset >= 0; offset -= 1) {
      const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      buckets.push({ key, label: new Intl.DateTimeFormat("en", { month: "short" }).format(date) });
    }
  } else {
    const days = period === "7D" ? 7 : 30;
    for (let offset = days - 1; offset >= 0; offset -= 1) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      buckets.push({ key, label: new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date) });
    }
  }
  return buckets;
}

function niceAxisMaximum(value: number) {
  if (value <= 0) return 10;
  const power = 10 ** Math.floor(Math.log10(value));
  return Math.ceil(value / power) * power;
}

function chooseLabelIndexes(length: number) {
  const count = Math.min(length, 7);
  if (count <= 1) return [0];
  return [...new Set(Array.from({ length: count }, (_, index) => Math.round((index * (length - 1)) / (count - 1))))];
}

function ChannelMark({ channel, size = "normal" }: { channel: ChannelId; size?: "small" | "normal" }) {
  const item = CHANNELS.find((candidate) => candidate.id === channel)!;
  const dimensions = size === "small" ? "h-5 w-5 rounded-[6px] text-[11px]" : "h-7 w-7 rounded-[9px] text-[14px]";
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center font-bold ${dimensions}`}
      style={{ backgroundColor: item.color, color: item.ink }}
    >
      {item.mark}
    </span>
  );
}

function Popup({ title, labelledBy, onClose, children }: { title: string; labelledBy: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#162d25]/45 p-4 backdrop-blur-sm"
      onClick={onClose}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className="w-full max-w-[480px] rounded-[24px] border border-white/80 bg-white p-5 shadow-[0_24px_80px_rgba(12,35,25,0.28)] sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id={labelledBy} className="text-[20px] font-semibold tracking-[-0.03em] text-[#203c30]">{title}</h2>
          <button type="button" onClick={onClose} aria-label={`Close ${title}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#dce7de] text-[#51665a] transition hover:bg-[#f2f7f3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f]"><X size={17} /></button>
        </div>
        {children}
      </section>
    </div>
  );
}

interface MarketingPerformancePanelProps {
  monthlyBudget: number;
  preferredChannels: string[];
}

export default function MarketingPerformancePanel({
  monthlyBudget,
  preferredChannels,
}: MarketingPerformancePanelProps) {
  const [period, setPeriod] = useState<ChartPeriod>("7D");
  const [selectedPointIndex, setSelectedPointIndex] = useState<number | null>(null);
  const [entryOpen, setEntryOpen] = useState(false);
  const [allocationOpen, setAllocationOpen] = useState(false);
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  const engagementSnapshot = useSyncExternalStore(subscribeEngagement, getEngagementSnapshot, getServerEngagementSnapshot);
  const allocatedBudgetSnapshot = useSyncExternalStore(subscribeAllocatedBudget, getAllocatedBudgetSnapshot, getServerAllocatedBudgetSnapshot);
  const actionPlanSnapshot = useSyncExternalStore(subscribeActionPlan, getActionPlanSnapshot, getServerActionPlanSnapshot);
  const channelMixSnapshot = useSyncExternalStore(subscribeAllocatedBudget, getChannelMixSnapshot, getServerChannelMixSnapshot);
  const engagementEntries = useMemo(() => parseEngagementEntries(engagementSnapshot), [engagementSnapshot]);
  const storedAllocation = allocatedBudgetSnapshot === "" ? monthlyBudget : Number(allocatedBudgetSnapshot);
  const allocatedTotal = Number.isFinite(storedAllocation) ? Math.max(0, Math.min(monthlyBudget, storedAllocation)) : monthlyBudget;
  const spentTotal = useMemo(() => getCompletedTasksSpendFromRaw(actionPlanSnapshot), [actionPlanSnapshot]);
  const availableAmount = Math.max(0, allocatedTotal - spentTotal);
  const availablePercent = allocatedTotal > 0 ? Math.round((availableAmount / allocatedTotal) * 100) : 0;

  const channelBreakdown = useMemo(() => {
    void channelMixSnapshot;
    void allocatedBudgetSnapshot;
    const allocations = readStoredChannelAllocations(monthlyBudget, preferredChannels);
    const tasks = parseActionPlanTasks(actionPlanSnapshot);
    const tierChannels = getSortedTierChannels(monthlyBudget, preferredChannels);
    return tierChannels.map((channelId) => {
      const meta = CHANNEL_META[channelId];
      const allocated = allocations[channelId] ?? 0;
      const spent = tasks.reduce(
        (sum, task) => (task.channel === channelId && task.completed ? sum + task.budget : sum),
        0
      );
      const remaining = Math.max(0, allocated - spent);
      const spendPercent = allocated > 0 ? Math.min(100, Math.round((spent / allocated) * 100)) : 0;
      return {
        id: channelId,
        label: meta.label,
        mark: meta.mark,
        color: meta.color,
        background: meta.background,
        allocated,
        spent,
        remaining,
        spendPercent,
      };
    });
  }, [actionPlanSnapshot, allocatedBudgetSnapshot, channelMixSnapshot, monthlyBudget, preferredChannels]);
  const [entryDate, setEntryDate] = useState(getTodayKey);
  const [entryChannel, setEntryChannel] = useState<ChannelId>(() => {
    const preferred = preferredChannels.find(isChannel);
    return preferred ?? "Facebook";
  });
  const [entryPeople, setEntryPeople] = useState("");
  const [allocationDraft, setAllocationDraft] = useState("0");

  const buckets = useMemo(() => makeBuckets(period), [period]);
  const chart = useMemo(() => {
    const channelValues = Object.fromEntries(CHANNELS.map(({ id }) => [id, buckets.map(() => 0)])) as Record<ChannelId, number[]>;
    const overall = buckets.map(() => 0);
    const bucketIndexes = new Map(buckets.map((bucket, index) => [bucket.key, index]));

    engagementEntries.forEach((entry) => {
      const key = period === "1Y" ? entry.date.slice(0, 7) : entry.date;
      const index = bucketIndexes.get(key);
      if (index === undefined) return;
      channelValues[entry.channel][index] += entry.people;
      overall[index] += entry.people;
    });

    const maximum = Math.max(0, ...overall, ...Object.values(channelValues).flat());
    return { channelValues, overall, maximum, total: overall.reduce((sum, value) => sum + value, 0) };
  }, [buckets, engagementEntries, period]);

  const visibleChannels = useMemo(() => {
    const tierChannels = getSortedTierChannels(monthlyBudget, preferredChannels);
    const visible = new Set<ChannelId>(tierChannels);
    engagementEntries.forEach((entry) => visible.add(entry.channel));
    return tierChannels
      .concat(
        CHANNELS.map((c) => c.id).filter((id) => !tierChannels.includes(id))
      )
      .filter((id) => visible.has(id))
      .map((id) => CHANNELS.find((channel) => channel.id === id)!);
  }, [engagementEntries, monthlyBudget, preferredChannels]);

  const handleEngagementUpdate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const people = Number(entryPeople);
    if (!entryDate || entryPeople.trim() === "" || !Number.isFinite(people) || people < 0) return;

    const updated = [
      ...engagementEntries.filter((entry) => !(entry.date === entryDate && entry.channel === entryChannel)),
      { date: entryDate, channel: entryChannel, people: Math.floor(people) },
    ].sort((a, b) => a.date.localeCompare(b.date) || a.channel.localeCompare(b.channel));
    writeLocalSnapshot(ENGAGEMENT_STORAGE_KEY, JSON.stringify(updated), ENGAGEMENT_CHANGE_EVENT);
    setEntryPeople("");
    setEntryOpen(false);
  };

  const openAllocationEditor = () => {
    setAllocationDraft(String(allocatedTotal));
    setAllocationOpen(true);
  };

  const handleAllocationSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const rawAmount = Number(allocationDraft);
    if (!Number.isFinite(rawAmount) || rawAmount < 0) return;
    writeLocalSnapshot(
      ALLOCATED_BUDGET_STORAGE_KEY,
      String(Math.min(monthlyBudget, Math.floor(rawAmount))),
      ALLOCATION_CHANGE_EVENT
    );
    setAllocationOpen(false);
  };

  const plot = { left: 24, right: 24, top: 18, bottom: 34, width: 760, height: 300 };
  const plotWidth = plot.width - plot.left - plot.right;
  const plotHeight = plot.height - plot.top - plot.bottom;
  const axisMaximum = niceAxisMaximum(chart.maximum);
  const pointX = (index: number) => plot.left + (index / Math.max(1, buckets.length - 1)) * plotWidth;
  const pointY = (value: number) => plot.top + plotHeight - (value / axisMaximum) * plotHeight;
  const handleChartClick = (event: React.MouseEvent<SVGSVGElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (bounds.width <= 0 || buckets.length === 0) return;
    const viewX = ((event.clientX - bounds.left) / bounds.width) * plot.width;
    const boundedX = Math.max(plot.left, Math.min(plot.width - plot.right, viewX));
    const ratio = (boundedX - plot.left) / plotWidth;
    setSelectedPointIndex(Math.round(ratio * (buckets.length - 1)));
  };
  const makeSmoothPath = (values: number[]) => {
    const points = values.map((value, index) => ({ x: pointX(index), y: pointY(value) }));
    if (!points.length) return "";
    let path = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
    for (let index = 0; index < points.length - 1; index += 1) {
      const previous = points[Math.max(0, index - 1)];
      const current = points[index];
      const next = points[index + 1];
      const afterNext = points[Math.min(points.length - 1, index + 2)];
      const segmentMinY = Math.min(current.y, next.y);
      const segmentMaxY = Math.max(current.y, next.y);
      const firstControlX = current.x + (next.x - previous.x) / 6;
      const firstControlY = Math.max(segmentMinY, Math.min(segmentMaxY, current.y + (next.y - previous.y) / 6));
      const secondControlX = next.x - (afterNext.x - current.x) / 6;
      const secondControlY = Math.max(segmentMinY, Math.min(segmentMaxY, next.y - (afterNext.y - current.y) / 6));
      path += ` C${firstControlX.toFixed(1)},${firstControlY.toFixed(1)} ${secondControlX.toFixed(1)},${secondControlY.toFixed(1)} ${next.x.toFixed(1)},${next.y.toFixed(1)}`;
    }
    return path;
  };
  const overallPath = makeSmoothPath(chart.overall);
  const areaPath = `${overallPath} L${pointX(buckets.length - 1).toFixed(1)},${(plot.top + plotHeight).toFixed(1)} L${pointX(0).toFixed(1)},${(plot.top + plotHeight).toFixed(1)} Z`;
  const labelIndexes = chooseLabelIndexes(buckets.length);

  return (
    <div className="grid gap-4 md:h-[calc(100vh-280px)] md:min-h-[450px] md:grid-cols-[minmax(0,2.1fr)_minmax(280px,0.95fr)]">
      <section className="flex min-h-[340px] flex-col rounded-[22px] border border-[#e3e7f2] bg-[linear-gradient(145deg,rgba(255,255,255,0.96),rgba(243,246,255,0.93))] p-4 shadow-[0_18px_50px_rgba(47,55,88,0.10)] backdrop-blur-2xl sm:min-h-[420px] sm:rounded-[26px] sm:p-5 md:h-[calc(100vh-280px)] md:min-h-[450px]">
        <header className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <h2 className="text-[19px] font-semibold tracking-[-0.035em] text-[#1c2030] sm:text-[24px]">Customer engagement</h2>
          <div className="flex shrink-0 items-center gap-2 sm:ml-auto">
            <div role="tablist" aria-label="Engagement chart period" className="inline-flex rounded-xl border border-white bg-white/80 p-1 shadow-sm">
              {(["7D", "30D", "1Y"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  role="tab"
                  aria-selected={period === option}
                  onClick={() => {
                    setPeriod(option);
                    setSelectedPointIndex(null);
                  }}
                  className={`h-7 min-w-10 rounded-lg px-2.5 text-[10px] font-semibold transition ${period === option ? "bg-[#f1f0fc] text-[#352e67] shadow-sm" : "text-[#71788a] hover:bg-[#f7f7fb] hover:text-[#282e41]"}`}
                >
                  {option}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setEntryOpen(true)}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-[#dfe3f1] bg-white/90 px-4 text-[12px] font-semibold text-[#403982] shadow-sm transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7771c9]"
            >
              Update
            </button>
          </div>
        </header>

        <div className="relative mt-3 min-h-[220px] flex-1 overflow-hidden rounded-[18px] border border-white/90 bg-[linear-gradient(145deg,rgba(248,249,255,0.98),rgba(239,246,252,0.93))] px-0 pb-2 pt-1 sm:-mx-4 sm:min-h-[250px] sm:rounded-[20px] sm:px-1 md:min-h-0">
          <svg
            viewBox={`0 0 ${plot.width} ${plot.height}`}
            role="button"
            tabIndex={0}
            aria-label={`Customer engagement chart for ${period}. Select the chart to view the count for a date.`}
            aria-pressed={selectedPointIndex !== null}
            onClick={handleChartClick}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setSelectedPointIndex((current) => current === null ? 0 : null);
              } else if (event.key === "Escape") {
                setSelectedPointIndex(null);
              }
            }}
            preserveAspectRatio="none"
            className="h-full min-h-[225px] w-full cursor-crosshair overflow-visible outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#7771c9] md:min-h-0"
          >
            <defs>
              <linearGradient id="engagement-line-gradient" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0%" stopColor="#8d6cf5" />
                <stop offset="52%" stopColor="#687ef5" />
                <stop offset="100%" stopColor="#32c3e7" />
              </linearGradient>
              <linearGradient id="engagement-area-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#8d7df4" stopOpacity="0.20" />
                <stop offset="100%" stopColor="#93c6ef" stopOpacity="0.015" />
              </linearGradient>
              <filter id="engagement-line-glow" x="-20%" y="-30%" width="140%" height="160%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>
            {[0, 0.5, 1].map((fraction) => {
              const y = plot.top + plotHeight * fraction;
              return (
                <g key={fraction}>
                  <line x1={plot.left} x2={plot.width - plot.right} y1={y} y2={y} stroke="#dfe3ef" strokeDasharray={fraction === 1 ? undefined : "2 6"} />
                </g>
              );
            })}
            {chart.total > 0 && (
              <>
                <path d={areaPath} fill="url(#engagement-area-fill)" />
                {visibleChannels.map((channel) => {
                  const values = chart.channelValues[channel.id];
                  if (!values.some((value) => value > 0)) return null;
                  return (
                    <path
                      key={channel.id}
                      d={makeSmoothPath(values)}
                      fill="none"
                      stroke={channel.color}
                      strokeWidth="2"
                      strokeDasharray="5 6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity="0.85"
                    />
                  );
                })}
                <path d={overallPath} fill="none" stroke="url(#engagement-line-gradient)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" filter="url(#engagement-line-glow)" />
                {chart.overall.map((value, index) => value > 0 ? (
                  <circle key={buckets[index].key} cx={pointX(index)} cy={pointY(value)} r="3.5" fill="#ffffff" stroke="#6b7def" strokeWidth="2">
                    <title>{`${buckets[index].label}: ${value} people engaged`}</title>
                  </circle>
                ) : null)}
              </>
            )}
            {selectedPointIndex !== null && (
              <g pointerEvents="none">
                <line x1={pointX(selectedPointIndex)} x2={pointX(selectedPointIndex)} y1={plot.top} y2={plot.top + plotHeight} stroke="#7771c9" strokeDasharray="3 5" strokeOpacity="0.65" />
                <circle cx={pointX(selectedPointIndex)} cy={pointY(chart.overall[selectedPointIndex])} r="5" fill="#ffffff" stroke="#625db2" strokeWidth="2.5" />
              </g>
            )}
            {labelIndexes.map((index) => (
              <text key={buckets[index].key} x={pointX(index)} y={plot.height - 10} textAnchor="middle" fill="#747b8e" fontSize="10">
                {buckets[index].label}
              </text>
            ))}
          </svg>
          {selectedPointIndex !== null && (
            <div
              role="status"
              aria-live="polite"
              className="absolute top-3 z-20 w-[172px] -translate-x-1/2 rounded-xl border border-[#dfe3f1] bg-white/95 p-3 text-left shadow-[0_8px_24px_rgba(35,42,70,0.16)] backdrop-blur"
              style={{ left: `clamp(90px, ${(pointX(selectedPointIndex) / plot.width) * 100}%, calc(100% - 90px))` }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#53566a]">{buckets[selectedPointIndex].label}</span>
                <button type="button" onClick={() => setSelectedPointIndex(null)} aria-label="Close engagement detail" className="grid h-5 w-5 shrink-0 place-items-center rounded-md text-[#777b8c] transition hover:bg-[#f0f1f7] hover:text-[#383b4d]"><X size={12} /></button>
              </div>
              <p className="mt-1 text-[13px] font-semibold text-[#25283a]">{chart.overall[selectedPointIndex].toLocaleString("en-LK")} people engaged</p>
              {visibleChannels.some((channel) => chart.channelValues[channel.id][selectedPointIndex] > 0) && (
                <div className="mt-2 space-y-1 border-t border-[#ececf2] pt-2">
                  {visibleChannels.filter((channel) => chart.channelValues[channel.id][selectedPointIndex] > 0).map((channel) => (
                    <div key={channel.id} className="flex items-center justify-between gap-2 text-[10px] text-[#73778a]">
                      <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: channel.color }} />{channel.name}</span>
                      <strong className="font-semibold text-[#4b4e62]">{chart.channelValues[channel.id][selectedPointIndex].toLocaleString("en-LK")}</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1" aria-label="Chart legend">
          <span className="inline-flex items-center gap-2 text-[10px] font-semibold text-[#45495e]"><span className="h-0.5 w-5 rounded-full bg-gradient-to-r from-[#8d6cf5] to-[#32c3e7]" />Overall</span>
          {visibleChannels.map((channel) => (
            <span key={channel.id} className="inline-flex items-center gap-1.5 text-[10px] font-medium text-[#70778a]">
              <ChannelMark channel={channel.id} size="small" />
              <span className="h-0 w-4 border-t-2 border-dashed" style={{ borderColor: channel.color }} />
              {channel.name}
            </span>
          ))}
        </div>
      </section>

      <aside className="flex min-h-0 flex-col rounded-[22px] border border-[#e7e5ed] bg-[linear-gradient(145deg,rgba(255,255,255,0.97),rgba(250,248,252,0.94))] p-4 shadow-[0_18px_50px_rgba(47,55,88,0.09)] backdrop-blur-2xl sm:rounded-[26px] sm:p-5 md:h-[calc(100vh-280px)] md:min-h-[450px]">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[19px] font-semibold tracking-[-0.03em] text-[#1d202d]">Marketing budget</h2>
          <button
            type="button"
            onClick={openAllocationEditor}
            aria-label="Edit allocated budget"
            title="Edit allocated budget"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[#e2e1ea] bg-white/90 text-[#4a4a61] transition hover:bg-white hover:text-[#28253f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7771c9]"
          >
            <Pencil size={15} />
          </button>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center">
          <svg viewBox="0 0 240 136" role="img" aria-label={`${availablePercent}% of allocated marketing budget available`} className="h-[140px] w-full max-w-[270px] shrink-0">
            <defs>
              <linearGradient id="budget-meter-gradient" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0%" stopColor="#8d6cf5" />
                <stop offset="100%" stopColor="#32c3e7" />
              </linearGradient>
            </defs>
            <path d="M32 106 A88 88 0 0 1 208 106" fill="none" stroke="#efeff4" strokeWidth="15" strokeLinecap="round" />
            <path d="M32 106 A88 88 0 0 1 208 106" pathLength="100" fill="none" stroke="url(#budget-meter-gradient)" strokeWidth="15" strokeLinecap="round" strokeDasharray={`${availablePercent} 100`} />
            {availablePercent > 0 && (() => {
              const angle = Math.PI - (availablePercent / 100) * Math.PI;
              const x = 120 + 88 * Math.cos(angle);
              const y = 106 - 88 * Math.sin(angle);
              return <circle cx={x} cy={y} r="6.5" fill="white" stroke="#8174e4" strokeWidth="2.5" />;
            })()}
            <text x="120" y="77" textAnchor="middle" fill="#202131" fontSize="30" fontWeight="700">{availablePercent}%</text>
            <text x="120" y="99" textAnchor="middle" fill="#7a7b88" fontSize="12">available balance</text>
          </svg>

          <div className="mt-2 w-full max-w-[340px] divide-y divide-[#ebe9ef] overflow-hidden rounded-[17px] border border-[#eae8ef] bg-white/75 px-4">
            <div className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-[12px] text-[#737485]">Allocated budget</span>
              <strong className="text-[14px] font-semibold text-[#252535]">{formatLkr(allocatedTotal)}</strong>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-[12px] text-[#737485]">Available budget</span>
              <strong className="text-[14px] font-semibold text-[#252535]">{formatLkr(availableAmount)}</strong>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-[12px] text-[#737485]">Spent on tasks</span>
              <strong className="text-[14px] font-semibold text-[#6f7083]">
                {spentTotal > 0 ? `- ${formatLkr(spentTotal)}` : formatLkr(0)}
              </strong>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setBreakdownOpen(true)}
            className="mt-3 inline-flex h-10 w-full max-w-[340px] items-center justify-center gap-2 rounded-xl border border-[#dce7de] bg-white px-4 text-[12px] font-semibold text-[#2f6b4f] shadow-xs transition hover:border-[#b9d3be] hover:bg-[#f1f7f2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] cursor-pointer"
          >
            <BarChart3 size={15} />
            View budget breakdown
          </button>
        </div>
      </aside>

      {entryOpen && (
        <Popup title="Update customer engagement" labelledBy="engagement-update-title" onClose={() => setEntryOpen(false)}>
          <form onSubmit={handleEngagementUpdate} className="mt-5 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-medium text-[#52665a]">Day</span>
              <input type="date" value={entryDate} onChange={(event) => setEntryDate(event.target.value)} required className="h-11 w-full rounded-xl border border-[#d7e3d9] bg-white px-3 text-[13px] text-[#344c3d] outline-none focus:border-[#5b9270] focus:ring-2 focus:ring-[#e0eee3]" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-medium text-[#52665a]">Channel</span>
              <select value={entryChannel} onChange={(event) => setEntryChannel(event.target.value as ChannelId)} className="h-11 w-full rounded-xl border border-[#d7e3d9] bg-white px-3 text-[13px] text-[#344c3d] outline-none focus:border-[#5b9270] focus:ring-2 focus:ring-[#e0eee3]">
                {CHANNELS.map((channel) => <option key={channel.id} value={channel.id}>{channel.name}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-medium text-[#52665a]">People engaged</span>
              <input type="number" min="0" step="1" inputMode="numeric" value={entryPeople} onChange={(event) => setEntryPeople(event.target.value)} placeholder="0" required className="h-11 w-full rounded-xl border border-[#d7e3d9] bg-white px-3 text-[13px] text-[#344c3d] outline-none placeholder:text-[#a0aea5] focus:border-[#5b9270] focus:ring-2 focus:ring-[#e0eee3]" />
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setEntryOpen(false)} className="h-10 rounded-xl border border-[#d7e2da] bg-white px-4 text-[13px] font-semibold text-[#52665a] transition hover:bg-[#f5f8f5]">Cancel</button>
              <button type="submit" disabled={entryPeople.trim() === "" || !entryDate} className="h-10 rounded-xl bg-[#514b99] px-5 text-[13px] font-semibold text-white transition hover:bg-[#413c82] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7771c9] disabled:cursor-not-allowed disabled:bg-[#a9a8be]">Update</button>
            </div>
          </form>
        </Popup>
      )}

      {allocationOpen && (
        <Popup title="Edit allocated budget" labelledBy="allocation-edit-title" onClose={() => setAllocationOpen(false)}>
          <form onSubmit={handleAllocationSave} className="mt-5 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-medium text-[#52665a]">Allocated budget (LKR)</span>
              <input type="number" min="0" max={monthlyBudget} step="1000" inputMode="numeric" value={allocationDraft} onChange={(event) => setAllocationDraft(event.target.value)} required className="h-11 w-full rounded-xl border border-[#d7e3d9] bg-white px-3 text-[13px] text-[#344c3d] outline-none focus:border-[#5b9270] focus:ring-2 focus:ring-[#e0eee3]" />
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setAllocationOpen(false)} className="h-10 rounded-xl border border-[#d7e2da] bg-white px-4 text-[13px] font-semibold text-[#52665a] transition hover:bg-[#f5f8f5]">Cancel</button>
              <button type="submit" disabled={allocationDraft.trim() === ""} className="h-10 rounded-xl bg-[#514b99] px-5 text-[13px] font-semibold text-white transition hover:bg-[#413c82] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7771c9] disabled:cursor-not-allowed disabled:bg-[#a9a8be]">Save</button>
            </div>
          </form>
        </Popup>
      )}

      {breakdownOpen && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-[#10291f]/55 p-3 backdrop-blur-sm sm:p-4"
          onClick={() => setBreakdownOpen(false)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setBreakdownOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="budget-breakdown-title"
            className="flex w-full max-w-[740px] flex-col overflow-hidden rounded-[22px] border border-[#dce7de] bg-white shadow-[0_24px_80px_rgba(12,35,25,0.28)]"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#e8eee9] bg-[linear-gradient(110deg,#f8fbf8,#ffffff)] px-4 py-3 sm:px-6 sm:py-3.5">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#668076]">
                  CHANNEL ALLOCATION
                </p>
                <h2 id="budget-breakdown-title" className="text-[18px] font-semibold tracking-[-0.02em] text-[#203c30] sm:text-[19px]">
                  Budget breakdown
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setBreakdownOpen(false)}
                aria-label="Close budget breakdown"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-[#dce7de] bg-white text-[#51665a] transition hover:bg-[#f2f7f3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] cursor-pointer"
              >
                <X size={16} />
              </button>
            </header>

            <div className="space-y-3 p-4 sm:space-y-3.5 sm:px-6 sm:py-4">
              {/* Overall totals */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-[#e1eae3] bg-[#f8faf8] px-3 py-2">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.11em] text-[#78877e] sm:text-[10px]">Allocated</p>
                  <p className="mt-0.5 text-[13px] font-semibold text-[#203c30] sm:text-[16px]">{formatLkr(allocatedTotal)}</p>
                </div>
                <div className="rounded-xl border border-[#d6e7da] bg-[#edf5ef] px-3 py-2">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.11em] text-[#4c7158] sm:text-[10px]">Available</p>
                  <p className="mt-0.5 text-[13px] font-semibold text-[#24563f] sm:text-[16px]">{formatLkr(availableAmount)}</p>
                </div>
                <div className="rounded-xl border border-[#e1eae3] bg-[#f8faf8] px-3 py-2">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.11em] text-[#78877e] sm:text-[10px]">Spent</p>
                  <p className="mt-0.5 text-[13px] font-semibold text-[#485b50] sm:text-[16px]">{formatLkr(spentTotal)}</p>
                </div>
              </div>

              {/* Per-channel compact grid */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-2.5">
                {channelBreakdown.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-xl border border-[#e2ebe4] bg-white p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[13px] font-bold"
                          style={{ backgroundColor: item.background, color: item.color }}
                        >
                          {item.mark}
                        </span>
                        <div className="min-w-0">
                          <h3 className="truncate text-[13px] font-semibold leading-tight text-[#203c30]">{item.label}</h3>
                          <p className="text-[10px] text-[#78877e]">{item.spendPercent}% spent</p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#edf5ef] px-2 py-0.5 text-[10px] font-semibold text-[#285c43]">
                        {formatLkr(item.remaining)} left
                      </span>
                    </div>

                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#eaf1ec]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${item.spendPercent}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>

                    <div className="mt-2 grid grid-cols-3 gap-1.5 text-[10px]">
                      <div>
                        <p className="text-[#7d8b82]">Allocated</p>
                        <p className="font-semibold text-[#243e30]">{formatLkr(item.allocated)}</p>
                      </div>
                      <div>
                        <p className="text-[#7d8b82]">Spent</p>
                        <p className="font-semibold text-[#485b50]">{formatLkr(item.spent)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[#7d8b82]">Remaining</p>
                        <p className="font-semibold text-[#24563f]">{formatLkr(item.remaining)}</p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            <footer className="flex shrink-0 justify-end border-t border-[#edf1ed] bg-[#fbfcfb] px-4 py-2.5 sm:px-6">
              <button
                type="button"
                onClick={() => setBreakdownOpen(false)}
                className="h-9 rounded-xl border border-[#d7e2da] bg-white px-4 text-[12px] font-semibold text-[#355a48] transition hover:bg-[#f0f6f1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] cursor-pointer"
              >
                Close
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
