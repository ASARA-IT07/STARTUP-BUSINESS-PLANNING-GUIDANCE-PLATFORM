"use client";

import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleCheck,
  ListChecks,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  ACTION_PLAN_CHANGE_EVENT,
  ACTION_PLAN_STORAGE_KEY,
  ALLOCATED_BUDGET_STORAGE_KEY,
  ALLOCATION_CHANGE_EVENT,
  CHANNEL_META,
  CHANNEL_MIX_STORAGE_KEY,
  type ActionPlanTask,
  type ChannelAllocations,
  type ChannelId,
  formatLkr,
  getSortedTierChannels,
  parseActionPlanTasks,
  readStoredChannelAllocations,
} from "@/lib/marketingBudget";

export type PlanPeriod = "week" | "month";

interface MarketingPlanCalendarProps {
  period: PlanPeriod;
  onPeriodChange: (period: PlanPeriod) => void;
  monthlyBudget: number;
  preferredChannels: string[];
}

const WEEK_TITLES = [
  "Week 01",
  "Week 02",
  "Week 03",
  "Week 04",
];

const RECOMMENDED_DAYS = [0, 2, 4]; // Mon, Wed, Fri — leaving other days open

const memorySnapshots = new Map<string, string>();

function getStoredSnapshot(key: string, fallback: string) {
  if (typeof window === "undefined") return fallback;
  try {
    return memorySnapshots.get(key) ?? window.localStorage.getItem(key) ?? fallback;
  } catch {
    return memorySnapshots.get(key) ?? fallback;
  }
}

function subscribeStorage(onChange: () => void, eventName: string) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", onChange);
  window.addEventListener(eventName, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(eventName, onChange);
  };
}

function roundToHundred(amount: number) {
  return Math.max(0, Math.round(amount / 100) * 100);
}

function getMondayOfCurrentWeek(): Date {
  const now = new Date();
  const day = now.getDay(); // 0 = Sun, 1 = Mon, ... 6 = Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday);
}

function getDateForSlot(monday: Date, weekIndex: number, dayIndex: number): Date {
  return new Date(
    monday.getFullYear(),
    monday.getMonth(),
    monday.getDate() + weekIndex * 7 + dayIndex
  );
}

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatShortDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(date);
}

function formatWeekdayShort(date: Date): string {
  return new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(date);
}

function formatWeekRange(monday: Date, weekIndex: number): string {
  const start = getDateForSlot(monday, weekIndex, 0);
  const end = getDateForSlot(monday, weekIndex, 6);
  return `${formatShortDate(start)} – ${formatShortDate(end)}`;
}

const RECOMMENDED_TASK_TEMPLATES: Record<
  ChannelId,
  { title: string; description: string; weight: number }[]
> = {
  Facebook: [
    {
      title: "Publish main local offer post",
      description:
        "Share a clear product or service offer with real photos and a direct Message call-to-action.",
      weight: 0.35,
    },
    {
      title: "Boost top-performing offer locally",
      description:
        "Promote your best offer to customers inside your target service area with a spend cap.",
      weight: 0.35,
    },
    {
      title: "Retarget engaged page visitors",
      description:
        "Follow up with people who viewed or messaged your Page using a customer proof post.",
      weight: 0.2,
    },
  ],
  Instagram: [
    {
      title: "Publish product showcase Reels",
      description:
        "Create a short vertical video demonstrating key benefits and pricing or ordering steps.",
      weight: 0.35,
    },
    {
      title: "Run Stories FAQ & poll sequence",
      description:
        "Answer common buyer questions in Stories and save key details to a profile Highlight.",
      weight: 0.3,
    },
    {
      title: "Promote best visual carousel",
      description:
        "Put focused promotion behind your strongest visual post to expand local reach.",
      weight: 0.25,
    },
  ],
  WhatsApp: [
    {
      title: "Set up WhatsApp Business catalogue",
      description:
        "Add top products or service packages with clear prices, photos, and quick-reply templates.",
      weight: 0.4,
    },
    {
      title: "Share broadcast update to opt-in leads",
      description:
        "Send a helpful availability or seasonal offer update to customers who opted in.",
      weight: 0.3,
    },
    {
      title: "Follow up pending customer enquiries",
      description:
        "Check in with recent enquiries using labels and convert open chats into confirmed orders.",
      weight: 0.2,
    },
  ],
  "Google Search": [
    {
      title: "Optimize Google Business Profile",
      description:
        "Update opening hours, service area, photos, and primary categories for local search.",
      weight: 0.25,
    },
    {
      title: "Launch focused local search campaign",
      description:
        "Target high-intent local keywords with a clear landing link or click-to-call goal.",
      weight: 0.4,
    },
    {
      title: "Review search terms & refine ads",
      description:
        "Pause irrelevant search queries and shift budget toward keywords driving real enquiries.",
      weight: 0.25,
    },
  ],
  TikTok: [
    {
      title: "Post short behind-the-scenes demo",
      description:
        "Film a quick native clip showing how your product or service solves a real problem.",
      weight: 0.35,
    },
    {
      title: "Test customer FAQ video hook",
      description:
        "Answer a frequent buyer question in the first three seconds with clear captions.",
      weight: 0.3,
    },
    {
      title: "Promote top organic clip locally",
      description:
        "Run a small local promotion on the video with the strongest watch time and saves.",
      weight: 0.25,
    },
  ],
  YouTube: [
    {
      title: "Publish product walkthrough video",
      description:
        "Upload a clear 60–90 second demonstration explaining value, usage, and how to order.",
      weight: 0.4,
    },
    {
      title: "Create customer FAQ & proof clip",
      description:
        "Address common buying objections and add direct contact links in the description.",
      weight: 0.3,
    },
    {
      title: "Promote high-intent demo video",
      description:
        "Run a tightly scoped local campaign around your highest-converting walkthrough.",
      weight: 0.2,
    },
  ],
};

function createRecommendedTasks(
  monthlyBudget: number,
  preferredChannels: string[],
  channelAllocations: ChannelAllocations
): ActionPlanTask[] {
  const activeChannels = getSortedTierChannels(monthlyBudget, preferredChannels);
  const rawList: Omit<ActionPlanTask, "weekIndex" | "dayIndex">[] = [];

  activeChannels.forEach((channel) => {
    const channelBudget = channelAllocations[channel] ?? 0;
    const templates = RECOMMENDED_TASK_TEMPLATES[channel];
    let remaining = channelBudget;

    templates.forEach((template, idx) => {
      const suggested =
        channelBudget > 0
          ? Math.min(remaining, roundToHundred(channelBudget * template.weight))
          : 0;
      remaining = Math.max(0, remaining - suggested);
      rawList.push({
        id: `rec-${channel.toLowerCase().replace(/\s+/g, "-")}-${idx + 1}`,
        channel,
        title: template.title,
        description: template.description,
        budget: suggested,
        completed: false,
      });
    });
  });

  // Place ~3 recommended tasks per week on Mon, Wed, Fri so other days clearly remain free
  return rawList.map((item, index) => {
    const weekIndex = index % 4;
    const slotInWeek = Math.floor(index / 4);
    const dayIndex = RECOMMENDED_DAYS[slotInWeek % RECOMMENDED_DAYS.length];
    return {
      ...item,
      weekIndex,
      dayIndex,
    };
  });
}

function writeActionPlanTasks(tasks: ActionPlanTask[]) {
  const serialized = JSON.stringify(tasks);
  try {
    window.localStorage.setItem(ACTION_PLAN_STORAGE_KEY, serialized);
    memorySnapshots.delete(ACTION_PLAN_STORAGE_KEY);
  } catch {
    memorySnapshots.set(ACTION_PLAN_STORAGE_KEY, serialized);
  }
  window.dispatchEvent(new Event(ACTION_PLAN_CHANGE_EVENT));
}

export default function MarketingPlanCalendar({
  period,
  onPeriodChange,
  monthlyBudget,
  preferredChannels,
}: MarketingPlanCalendarProps) {
  const [activeWeek, setActiveWeek] = useState(0);
  const [focusedDay, setFocusedDay] = useState<number | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);

  const [draftWeek, setDraftWeek] = useState(0);
  const [draftDay, setDraftDay] = useState(0);
  const [draftChannel, setDraftChannel] = useState<ChannelId>("Facebook");
  const [draftTitle, setDraftTitle] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [draftBudget, setDraftBudget] = useState(0);
  const [formError, setFormError] = useState("");

  const monday = useMemo(() => getMondayOfCurrentWeek(), []);
  const today = useMemo(() => new Date(), []);

  const actionPlanRaw = useSyncExternalStore(
    (onChange) => subscribeStorage(onChange, ACTION_PLAN_CHANGE_EVENT),
    () => getStoredSnapshot(ACTION_PLAN_STORAGE_KEY, ""),
    () => ""
  );

  const allocationSignature = useSyncExternalStore(
    (onChange) => subscribeStorage(onChange, ALLOCATION_CHANGE_EVENT),
    () =>
      `${getStoredSnapshot(CHANNEL_MIX_STORAGE_KEY, "")}|${getStoredSnapshot(ALLOCATED_BUDGET_STORAGE_KEY, "")}`,
    () => ""
  );

  const channelAllocations = useMemo(() => {
    void allocationSignature;
    return readStoredChannelAllocations(monthlyBudget, preferredChannels);
  }, [allocationSignature, monthlyBudget, preferredChannels]);

  const allocatedTotal = useMemo(() => {
    const activeChannels = getSortedTierChannels(monthlyBudget, preferredChannels);
    const tierSum = activeChannels.reduce(
      (sum, id) => sum + (channelAllocations[id] ?? 0),
      0
    );
    if (typeof window === "undefined") return tierSum;
    try {
      const stored = window.localStorage.getItem(ALLOCATED_BUDGET_STORAGE_KEY);
      if (stored !== null && Number.isFinite(Number(stored))) {
        return Math.max(0, Math.min(monthlyBudget, Number(stored)));
      }
    } catch {
      // Fall back to channel sum.
    }
    return tierSum;
  }, [channelAllocations, monthlyBudget, preferredChannels]);

  const hasSavedTasks = actionPlanRaw !== "";
  const defaultRecommendedTasks = useMemo(
    () => hasSavedTasks ? [] : createRecommendedTasks(monthlyBudget, preferredChannels, channelAllocations),
    [channelAllocations, hasSavedTasks, monthlyBudget, preferredChannels]
  );

  const tasks = useMemo(() => {
    if (!hasSavedTasks) return defaultRecommendedTasks;
    return parseActionPlanTasks(actionPlanRaw);
  }, [actionPlanRaw, defaultRecommendedTasks, hasSavedTasks]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.localStorage.getItem(ACTION_PLAN_STORAGE_KEY) === null) {
      writeActionPlanTasks(defaultRecommendedTasks);
    }
  }, [defaultRecommendedTasks]);

  useEffect(() => {
    if (!modalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [modalOpen]);

  const { completedCount, totalCount, completionPercent, totalPlannedBudget, spentBudget } = useMemo(() => {
    let completedCount = 0;
    let totalPlannedBudget = 0;
    let spentBudget = 0;
    for (const task of tasks) {
      totalPlannedBudget += task.budget;
      if (!task.completed) continue;
      completedCount += 1;
      spentBudget += task.budget;
    }
    const totalCount = tasks.length;
    return {
      completedCount,
      totalCount,
      completionPercent: totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0,
      totalPlannedBudget,
      spentBudget,
    };
  }, [tasks]);
  const availableBalance = Math.max(0, allocatedTotal - spentBudget);

  const getChannelAssignedTotal = (channel: ChannelId, excludeTaskId?: string | null) =>
    tasks.reduce(
      (sum, task) =>
        task.channel === channel && task.id !== excludeTaskId ? sum + task.budget : sum,
      0
    );

  const getChannelRemainingForTask = (channel: ChannelId, excludeTaskId?: string | null) => {
    const channelCap = channelAllocations[channel] ?? 0;
    const usedByOthers = getChannelAssignedTotal(channel, excludeTaskId);
    return Math.max(0, channelCap - usedByOthers);
  };

  const toggleTask = (taskId: string) => {
    const updated = tasks.map((task) =>
      task.id === taskId ? { ...task, completed: !task.completed } : task
    );
    writeActionPlanTasks(updated);
  };

  const openAddModal = (weekIndex = activeWeek, dayIndex = focusedDay ?? 0) => {
    const activeChannels = getSortedTierChannels(monthlyBudget, preferredChannels);
    const defaultChan =
      activeChannels.find((id) => getChannelRemainingForTask(id) > 0) ??
      activeChannels[0] ??
      "Facebook";
    const maxForChan = getChannelRemainingForTask(defaultChan);
    setEditingTaskId(null);
    setDraftWeek(weekIndex);
    setDraftDay(dayIndex);
    setDraftChannel(defaultChan);
    setDraftTitle("");
    setDraftDescription("");
    setDraftBudget(Math.min(maxForChan, roundToHundred(maxForChan * 0.5)));
    setFormError("");
    setModalOpen(true);
  };

  const openEditModal = (task: ActionPlanTask) => {
    const maxForChan = getChannelRemainingForTask(task.channel, task.id);
    setEditingTaskId(task.id);
    setDraftWeek(task.weekIndex);
    setDraftDay(task.dayIndex);
    setDraftChannel(task.channel);
    setDraftTitle(task.title);
    setDraftDescription(task.description);
    setDraftBudget(Math.min(task.budget, maxForChan));
    setFormError("");
    setModalOpen(true);
  };

  const handleChannelSelect = (nextChannel: ChannelId) => {
    const maxForChan = getChannelRemainingForTask(nextChannel, editingTaskId);
    setDraftChannel(nextChannel);
    setDraftBudget((current) => Math.min(current, maxForChan));
    setFormError("");
  };

  const handleSaveTask = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedTitle = draftTitle.trim();
    if (!trimmedTitle) {
      setFormError("Please enter a task title.");
      return;
    }

    const maxAllowed = getChannelRemainingForTask(draftChannel, editingTaskId);
    const safeBudget = Math.max(0, Math.min(maxAllowed, Math.floor(draftBudget)));

    if (editingTaskId) {
      const updated = tasks.map((task) =>
        task.id === editingTaskId
          ? {
              ...task,
              weekIndex: draftWeek,
              dayIndex: draftDay,
              channel: draftChannel,
              title: trimmedTitle,
              description: draftDescription.trim(),
              budget: safeBudget,
            }
          : task
      );
      writeActionPlanTasks(updated);
    } else {
      const newTask: ActionPlanTask = {
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        weekIndex: draftWeek,
        dayIndex: draftDay,
        channel: draftChannel,
        title: trimmedTitle,
        description: draftDescription.trim(),
        budget: safeBudget,
        completed: false,
      };
      writeActionPlanTasks([...tasks, newTask]);
      setActiveWeek(draftWeek);
      setFocusedDay(null);
    }

    setModalOpen(false);
  };

  const handleDeleteTask = () => {
    if (!editingTaskId) return;
    writeActionPlanTasks(tasks.filter((task) => task.id !== editingTaskId));
    setModalOpen(false);
  };

  const selectableChannels = useMemo(
    () => getSortedTierChannels(monthlyBudget, preferredChannels),
    [monthlyBudget, preferredChannels]
  );

  const activeChannelCap = channelAllocations[draftChannel] ?? 0;
  const activeChannelMaxForDraft = getChannelRemainingForTask(draftChannel, editingTaskId);
  const clampedDraftBudget = Math.min(draftBudget, activeChannelMaxForDraft);
  const sliderPercent =
    activeChannelMaxForDraft > 0
      ? Math.min(100, Math.max(0, (clampedDraftBudget / activeChannelMaxForDraft) * 100))
      : 0;
  const sliderStep = activeChannelMaxForDraft >= 1000 ? 100 : 50;

  const currentWeekTasks = tasks.filter((task) => task.weekIndex === activeWeek);
  const currentWeekDays = useMemo(
    () =>
      Array.from({ length: 7 }, (_, dayIndex) => {
        const date = getDateForSlot(monday, activeWeek, dayIndex);
        const dayTasks = currentWeekTasks.filter((task) => task.dayIndex === dayIndex);
        return {
          dayIndex,
          date,
          weekday: formatWeekdayShort(date),
          dateLabel: formatShortDate(date),
          isToday: isSameCalendarDay(date, today),
          tasks: dayTasks,
        };
      }),
    [activeWeek, currentWeekTasks, monday, today]
  );

  const visibleDays =
    focusedDay === null
      ? currentWeekDays
      : currentWeekDays.filter((day) => day.dayIndex === focusedDay);

  const renderTaskCard = (task: ActionPlanTask, compact = false, dateText?: string) => {
    const channelMeta = CHANNEL_META[task.channel];
    return (
      <article
        key={task.id}
        className={`group flex flex-col justify-between gap-2.5 rounded-2xl border p-4 transition-all duration-300 ${
          task.completed
            ? "border-[#dce8df] bg-[#f6faf7] opacity-55"
            : "border-[#e4ece5] bg-white hover:border-[#bfd6c4] hover:shadow-[0_6px_20px_rgba(31,66,46,0.045)]"
        } ${compact ? "p-3" : ""}`}
      >
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => toggleTask(task.id)}
            aria-pressed={task.completed}
            aria-label={`${task.completed ? "Mark incomplete" : "Mark complete"}: ${task.title}`}
            className="mt-0.5 shrink-0 rounded-full text-[#2f6b4f] transition hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] focus-visible:ring-offset-2 cursor-pointer"
          >
            {task.completed ? (
              <CircleCheck size={20} />
            ) : (
              <Circle size={20} className="text-[#9cb1a2] hover:text-[#2f6b4f]" />
            )}
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                  style={{
                    backgroundColor: channelMeta.background,
                    color: channelMeta.color,
                  }}
                >
                  <span aria-hidden="true" className="font-bold">
                    {channelMeta.mark}
                  </span>
                  {channelMeta.label}
                </span>
                {dateText && (
                  <span className="rounded-full bg-[#f1f5f2] px-2 py-0.5 text-[10px] font-medium text-[#64786b]">
                    {dateText}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                    task.completed
                      ? "bg-[#e9f2eb] text-[#647b6c] line-through decoration-[#5a7563] decoration-[1.5px]"
                      : "bg-[#edf5ef] text-[#355a48]"
                  }`}
                >
                  {formatLkr(task.budget)}
                </span>
                {!compact && (
                  <button
                    type="button"
                    onClick={() => openEditModal(task)}
                    aria-label={`Edit task: ${task.title}`}
                    title="Edit task"
                    className="grid h-7 w-7 place-items-center rounded-lg border border-transparent text-[#6f8276] transition hover:border-[#d7e2da] hover:bg-[#f2f7f3] hover:text-[#244231] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] cursor-pointer"
                  >
                    <Pencil size={13} />
                  </button>
                )}
              </div>
            </div>

            <h3
              className={`mt-2 text-[13px] font-semibold leading-5 transition-all duration-300 ${
                task.completed
                  ? "text-[#6f8677] line-through decoration-[#4f6d5a] decoration-2"
                  : "text-[#223c2f]"
              }`}
            >
              {task.title}
            </h3>

            {!compact && task.description && (
              <p
                className={`mt-1 text-[11px] leading-5 transition-all duration-300 ${
                  task.completed
                    ? "text-[#829688] line-through decoration-[#75907e]"
                    : "text-[#6f7e74]"
                }`}
              >
                {task.description}
              </p>
            )}
          </div>
        </div>

        {compact && (
          <div className="flex items-center justify-end border-t border-[#eef3ef] pt-2">
            <button
              type="button"
              onClick={() => openEditModal(task)}
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#3f6a52] hover:text-[#204c37] cursor-pointer"
            >
              <Pencil size={11} />
              Edit
            </button>
          </div>
        )}
      </article>
    );
  };

  return (
    <>
      <section className="rounded-[22px] border border-[#dfe9e1] bg-white p-4 shadow-[0_10px_30px_rgba(31,66,46,0.045)] sm:rounded-[24px] sm:p-7">
        {/* Top Header: Title on left, Week/Month switch + Add task anchored at right corner */}
        <div className="flex flex-col gap-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#668076]">
              PLANNING RHYTHM
            </p>
            <h2 className="mt-1.5 text-[20px] font-semibold tracking-[-0.02em] text-[#203b2f]">
              Marketing action plan
            </h2>
            <p className="mt-1 text-[13px] text-[#74827a]">
              Track scheduled channel work by date and deduct completed task spend from your available balance.
            </p>
          </div>

          <div className="flex w-full shrink-0 items-center justify-between gap-2 sm:ml-auto sm:w-auto sm:justify-end sm:gap-2.5 sm:self-start">
            <div
              role="tablist"
              aria-label="Plan time period"
              className="inline-flex rounded-xl bg-[#f1f5f1] p-1"
            >
              {(["week", "month"] as const).map((view) => (
                <button
                  key={view}
                  type="button"
                  role="tab"
                  aria-selected={period === view}
                  onClick={() => onPeriodChange(view)}
                  className={`inline-flex h-8 min-w-[76px] items-center justify-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold capitalize transition cursor-pointer sm:min-w-[84px] sm:px-3.5 ${
                    period === view
                      ? "bg-white text-[#2f6b4f] shadow-sm"
                      : "text-[#78877d] hover:text-[#3f604b]"
                  }`}
                >
                  {view === "week" ? <CalendarDays size={14} /> : <ListChecks size={14} />}
                  {view}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => openAddModal(activeWeek, focusedDay ?? 0)}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#2f6b4f] px-4 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#24563f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] focus-visible:ring-offset-2 cursor-pointer"
            >
              <Plus size={15} />
              Add task
            </button>
          </div>
        </div>

        {/* Streamlined Week / Month Bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e7efe9] bg-[#f7faf8] px-4 py-3">
          {period === "week" ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={activeWeek === 0}
                onClick={() => {
                  setActiveWeek((week) => Math.max(0, week - 1));
                  setFocusedDay(null);
                }}
                aria-label="Previous week"
                className="grid h-8 w-8 place-items-center rounded-lg border border-[#dce6dd] bg-white text-[#4f6d5a] transition hover:bg-[#eef5ef] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>
              <div className="px-1">
                <p className="text-[13px] font-semibold text-[#243e30]">
                  Week {activeWeek + 1} · {formatWeekRange(monday, activeWeek)}
                </p>
              </div>
              <button
                type="button"
                disabled={activeWeek === 3}
                onClick={() => {
                  setActiveWeek((week) => Math.min(3, week + 1));
                  setFocusedDay(null);
                }}
                aria-label="Next week"
                className="grid h-8 w-8 place-items-center rounded-lg border border-[#dce6dd] bg-white text-[#4f6d5a] transition hover:bg-[#eef5ef] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white text-[#397153] shadow-xs">
                <CalendarDays size={16} />
              </span>
              <p className="text-[13px] font-semibold text-[#243e30]">
                {formatShortDate(getDateForSlot(monday, 0, 0))} – {formatShortDate(getDateForSlot(monday, 3, 6))}
                <span className="ml-2 text-[12px] font-normal text-[#6f8075]">
                  ({completedCount}/{totalCount} done · {completionPercent}%)
                </span>
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#687a6e]">
            <span>
              Planned <strong className="font-semibold text-[#203c30]">{formatLkr(totalPlannedBudget)}</strong>
            </span>
            <span className="text-[#cbd7cf]" aria-hidden="true">•</span>
            <span>
              Deducted <strong className="font-semibold text-[#203c30]">{formatLkr(spentBudget)}</strong>
            </span>
            <span className="text-[#cbd7cf]" aria-hidden="true">•</span>
            <span className="rounded-full bg-[#e9f4ec] px-2.5 py-0.5 font-semibold text-[#24563f]">
              Available {formatLkr(availableBalance)}
            </span>
          </div>
        </div>

        {/* Week View: Lightweight Day Filter + Unified 7-Day Schedule */}
        {period === "week" ? (
          <div className="mt-4 space-y-3">
            {/* Compact 7-day quick filter pills */}
            <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar sm:flex-wrap sm:overflow-visible sm:pb-0">
              <button
                type="button"
                aria-pressed={focusedDay === null}
                onClick={() => setFocusedDay(null)}
                className={`h-8 shrink-0 rounded-xl px-3 text-[11px] font-semibold transition cursor-pointer ${
                  focusedDay === null
                    ? "bg-[#2f6b4f] text-white shadow-xs"
                    : "border border-[#e2ebe4] bg-white text-[#5d7164] hover:border-[#bfd6c4]"
                }`}
              >
                All 7 days
              </button>
              {currentWeekDays.map((day) => {
                const hasWork = day.tasks.length > 0;
                const isSelected = focusedDay === day.dayIndex;
                return (
                  <button
                    key={day.dayIndex}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() =>
                      setFocusedDay((current) =>
                        current === day.dayIndex ? null : day.dayIndex
                      )
                    }
                    className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-[11px] font-semibold transition cursor-pointer ${
                      isSelected
                        ? "border-[#2f6b4f] bg-[#edf6ef] text-[#24563f]"
                        : hasWork
                          ? "border-[#d4e5d8] bg-[#f7fbf8] text-[#2c4b3a] hover:border-[#9ec2a7]"
                          : "border-[#eaeef0] bg-white text-[#86948b] hover:border-[#cfd8d2]"
                    }`}
                  >
                    <span>{day.weekday} {day.date.getDate()}</span>
                    {hasWork && (
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 rounded-full bg-[#2f6b4f]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Unified 7-Day Agenda Container */}
            <div className="divide-y divide-[#edf2ee] overflow-hidden rounded-2xl border border-[#e1ebe3] bg-white">
              {visibleDays.map((day) => {
                const hasWork = day.tasks.length > 0;
                return (
                  <div
                    key={day.dayIndex}
                    className={`flex flex-col gap-3 px-4 py-3.5 transition-colors sm:flex-row sm:items-start sm:gap-4 ${
                      hasWork ? "bg-white" : "bg-[#fbfcfb]"
                    }`}
                  >
                    {/* Date column */}
                    <div className="flex shrink-0 items-center justify-between gap-2 sm:w-[140px] sm:flex-col sm:items-start sm:pt-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[13px] font-semibold ${
                            hasWork ? "text-[#203c30]" : "text-[#829087]"
                          }`}
                        >
                          {day.weekday}, {day.dateLabel}
                        </span>
                        {day.isToday && (
                          <span className="rounded-full bg-[#2f6b4f] px-1.5 py-0.5 text-[9px] font-semibold text-white">
                            Today
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-[10px] font-medium ${
                          hasWork ? "text-[#467257]" : "text-[#9ca8a0]"
                        }`}
                      >
                        {hasWork
                          ? `${day.tasks.length} ${day.tasks.length === 1 ? "task" : "tasks"}`
                          : "Free day"}
                      </span>
                    </div>

                    {/* Tasks or empty indicator */}
                    <div className="min-w-0 flex-1">
                      {hasWork ? (
                        <div className="grid gap-2.5 md:grid-cols-2">
                          {day.tasks.map((task) => renderTaskCard(task))}
                        </div>
                      ) : (
                        <p className="text-[12px] text-[#99a69d] sm:py-1.5">
                          Nothing scheduled
                        </p>
                      )}
                    </div>

                    {/* Crisp '+' button */}
                    <button
                      type="button"
                      onClick={() => openAddModal(activeWeek, day.dayIndex)}
                      aria-label={`Add task on ${day.weekday}, ${day.dateLabel}`}
                      title={`Add task on ${day.weekday}, ${day.dateLabel}`}
                      className="grid h-8 w-8 shrink-0 place-items-center self-end rounded-xl border border-[#e1ebe3] bg-white text-[#4f6d5a] transition hover:border-[#2f6b4f] hover:bg-[#edf5ef] hover:text-[#2f6b4f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] sm:self-start cursor-pointer"
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Month View: 4 Weekly Cards with 7-day Date Activity Bar */
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {WEEK_TITLES.map((weekTitle, weekIdx) => {
              const weekTasks = tasks
                .filter((task) => task.weekIndex === weekIdx)
                .sort((a, b) => a.dayIndex - b.dayIndex);
              const weekDone = weekTasks.filter((task) => task.completed).length;
              const percent =
                weekTasks.length > 0 ? Math.round((weekDone / weekTasks.length) * 100) : 0;
              return (
                <article
                  key={weekTitle}
                  className="flex flex-col rounded-2xl border border-[#e5ece6] bg-[#fbfcfb] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#eaf2eb] px-2.5 py-1 text-[10px] font-bold tracking-[0.12em] text-[#456b54]">
                      {weekTitle.toUpperCase()}
                    </span>
                    <span className="text-[11px] font-medium text-[#6f8075]">
                      {formatWeekRange(monday, weekIdx)}
                    </span>
                  </div>

                  {/* 7-day mini calendar strip */}
                  <div className="mt-3 grid grid-cols-7 gap-1" aria-label={`Week ${weekIdx + 1} daily schedule`}>
                    {Array.from({ length: 7 }, (_, dayIndex) => {
                      const slotDate = getDateForSlot(monday, weekIdx, dayIndex);
                      const count = weekTasks.filter((t) => t.dayIndex === dayIndex).length;
                      return (
                        <div
                          key={dayIndex}
                          title={`${formatWeekdayShort(slotDate)}, ${formatShortDate(slotDate)}: ${count > 0 ? `${count} task(s)` : "Nothing to do"}`}
                          className={`flex flex-col items-center rounded-lg py-1 text-[9px] font-semibold ${
                            count > 0
                              ? "bg-[#e5f2e9] text-[#24563f]"
                              : "bg-[#f1f4f1] text-[#98a49c]"
                          }`}
                        >
                          <span>{formatWeekdayShort(slotDate).slice(0, 1)}</span>
                          <span className="text-[9px] font-medium">{slotDate.getDate()}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-3 flex items-center justify-between text-[10px] text-[#78877d]">
                    <span>{weekDone}/{weekTasks.length} done</span>
                    <span>{percent}%</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#e8eee9]">
                    <div
                      className="h-full rounded-full bg-[#4e8b63] transition-all"
                      style={{ width: `${percent}%` }}
                    />
                  </div>

                  <div className="mt-3 flex-1 space-y-2">
                    {weekTasks.map((task) => {
                      const taskDate = getDateForSlot(monday, weekIdx, task.dayIndex);
                      return renderTaskCard(
                        task,
                        true,
                        `${formatWeekdayShort(taskDate)} ${taskDate.getDate()}`
                      );
                    })}
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-[#e9efe9] pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveWeek(weekIdx);
                        setFocusedDay(null);
                        onPeriodChange("week");
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#397153] hover:text-[#204c37] cursor-pointer"
                    >
                      Open week <ChevronRight size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => openAddModal(weekIdx, 0)}
                      aria-label={`Add task to Week ${weekIdx + 1}`}
                      title={`Add task to Week ${weekIdx + 1}`}
                      className="grid h-7 w-7 place-items-center rounded-lg border border-[#dce6dd] bg-white text-[#4f6d5a] transition hover:border-[#2f6b4f] hover:bg-[#edf5ef] hover:text-[#2f6b4f] cursor-pointer"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Add / Edit Channel Task Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-[135] flex items-center justify-center bg-[#10291f]/55 p-3 backdrop-blur-sm sm:p-5"
          onClick={() => setModalOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="action-task-modal-title"
            className="flex max-h-[min(800px,calc(100dvh-24px))] w-full max-w-[660px] flex-col overflow-hidden rounded-[24px] border border-[#dce7de] bg-white shadow-[0_24px_80px_rgba(12,35,25,0.30)]"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[#e8eee9] bg-[linear-gradient(110deg,#f8fbf8,#ffffff)] px-5 py-4 sm:px-6">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#668076]">
                  MARKETING ACTION PLAN
                </p>
                <h2
                  id="action-task-modal-title"
                  className="mt-1 text-[20px] font-semibold tracking-[-0.02em] text-[#203c30]"
                >
                  {editingTaskId ? "Edit marketing task" : "Add marketing task"}
                </h2>
                <p className="mt-1 text-[12px] text-[#708077]">
                  Schedule this task on a date, link a marketing channel, and allocate budget from your channel mix.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close task modal"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#dce7de] bg-white text-[#51665a] transition hover:bg-[#f2f7f3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] cursor-pointer"
              >
                <X size={17} />
              </button>
            </header>

            <form onSubmit={handleSaveTask} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
                {/* Week Selection */}
                <div>
                  <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.13em] text-[#668076]">
                    Target week
                  </span>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[0, 1, 2, 3].map((week) => (
                      <button
                        key={week}
                        type="button"
                        aria-pressed={draftWeek === week}
                        onClick={() => setDraftWeek(week)}
                        className={`rounded-xl border px-2.5 py-2 text-center transition cursor-pointer ${
                          draftWeek === week
                            ? "border-[#2f6b4f] bg-[#edf5ef] text-[#24563f]"
                            : "border-[#dce7de] bg-white text-[#64786b] hover:border-[#b9d3be]"
                        }`}
                      >
                        <span className="block text-[12px] font-semibold">Week {week + 1}</span>
                        <span className="block text-[10px] opacity-80">
                          {formatWeekRange(monday, week)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Day / Date Selection */}
                <div>
                  <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.13em] text-[#668076]">
                    Scheduled date
                  </span>
                  <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-7">
                    {Array.from({ length: 7 }, (_, dayIndex) => {
                      const slotDate = getDateForSlot(monday, draftWeek, dayIndex);
                      const isSelected = draftDay === dayIndex;
                      return (
                        <button
                          key={dayIndex}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => setDraftDay(dayIndex)}
                          className={`rounded-xl border px-2 py-2 text-center transition cursor-pointer ${
                            isSelected
                              ? "border-[#2f6b4f] bg-[#edf5ef] text-[#24563f]"
                              : "border-[#dce7de] bg-white text-[#64786b] hover:border-[#b9d3be]"
                          }`}
                        >
                          <span className="block text-[10px] font-bold uppercase">
                            {formatWeekdayShort(slotDate)}
                          </span>
                          <span className="mt-0.5 block text-[11px] font-semibold">
                            {formatShortDate(slotDate)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Marketing Channel Selector */}
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.13em] text-[#668076]">
                      Select marketing channel
                    </span>
                    <span className="text-[11px] text-[#78877e]">
                      From Recommended marketing channels
                    </span>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {selectableChannels.map((channelId) => {
                      const meta = CHANNEL_META[channelId];
                      const channelTotal = channelAllocations[channelId] ?? 0;
                      const channelRemaining = getChannelRemainingForTask(
                        channelId,
                        editingTaskId
                      );
                      const isSelected = draftChannel === channelId;
                      return (
                        <button
                          key={channelId}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => handleChannelSelect(channelId)}
                          className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left transition cursor-pointer ${
                            isSelected
                              ? "border-[#2f6b4f] bg-[#f1f8f3] ring-2 ring-[#dcecdf]"
                              : "border-[#e1eae3] bg-white hover:border-[#b9d3be] hover:bg-[#fbfdfb]"
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[14px] font-bold"
                              style={{
                                backgroundColor: meta.background,
                                color: meta.color,
                              }}
                              aria-hidden="true"
                            >
                              {meta.mark}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-[12px] font-semibold text-[#203c30]">
                                {meta.label}
                              </p>
                              <p className="text-[10px] text-[#74847a]">
                                Pool: {formatLkr(channelTotal)}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              channelRemaining > 0
                                ? "bg-[#edf5ef] text-[#2d6247]"
                                : "bg-[#f3f5f3] text-[#85928a]"
                            }`}
                          >
                            {formatLkr(channelRemaining)} left
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Task Title */}
                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.13em] text-[#668076]">
                    Task
                  </span>
                  <input
                    type="text"
                    maxLength={120}
                    value={draftTitle}
                    onChange={(event) => {
                      setDraftTitle(event.target.value);
                      if (formError) setFormError("");
                    }}
                    placeholder="e.g., Boost weekend product offer post"
                    className="h-11 w-full rounded-xl border border-[#cbd7d0] bg-white px-3.5 text-[13px] text-[#243d31] placeholder-[#92a097] outline-none transition focus:border-[#2f6b4f] focus:ring-2 focus:ring-[#dcecdf]"
                  />
                </label>

                {/* Description */}
                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.13em] text-[#668076]">
                    Description
                  </span>
                  <textarea
                    rows={3}
                    maxLength={400}
                    value={draftDescription}
                    onChange={(event) => setDraftDescription(event.target.value)}
                    placeholder="Describe the goal, offer, or customer action for this task…"
                    className="w-full resize-y rounded-xl border border-[#cbd7d0] bg-white p-3.5 text-[13px] leading-5 text-[#354b3e] placeholder-[#92a097] outline-none transition focus:border-[#2f6b4f] focus:ring-2 focus:ring-[#dcecdf]"
                  />
                </label>

                {/* Task Budget Horizontal Grabbing Line */}
                <div className="rounded-2xl border border-[#e1eae3] bg-[#f8faf8] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="task-budget-slider"
                      className="text-[11px] font-semibold uppercase tracking-[0.13em] text-[#668076]"
                    >
                      Allocate task budget
                    </label>
                    <span className="rounded-full bg-[#edf5ef] px-3 py-1 text-[12px] font-semibold text-[#24563f]">
                      {formatLkr(clampedDraftBudget)}
                    </span>
                  </div>

                  <div className="mt-4">
                    <input
                      id="task-budget-slider"
                      type="range"
                      min={0}
                      max={activeChannelMaxForDraft}
                      step={
                        activeChannelMaxForDraft > 0
                          ? Math.min(sliderStep, activeChannelMaxForDraft)
                          : 1
                      }
                      value={clampedDraftBudget}
                      disabled={activeChannelMaxForDraft <= 0}
                      onChange={(event) => setDraftBudget(Number(event.target.value))}
                      aria-label={`Allocate budget for ${CHANNEL_META[draftChannel].label} task`}
                      aria-valuetext={`${formatLkr(clampedDraftBudget)} out of ${formatLkr(activeChannelMaxForDraft)} remaining on ${CHANNEL_META[draftChannel].label}`}
                      className="h-3 w-full cursor-grab appearance-none rounded-full accent-[#2f6b4f] active:cursor-grabbing focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#d7ead8] disabled:cursor-not-allowed disabled:opacity-50"
                      style={{
                        background: `linear-gradient(to right, #2f6b4f 0%, #2f6b4f ${sliderPercent}%, #dbe7dc ${sliderPercent}%, #dbe7dc 100%)`,
                      }}
                    />
                    <div className="mt-1.5 flex justify-between text-[10px] font-medium text-[#78877e]">
                      <span>LKR 0</span>
                      <span>Max {formatLkr(activeChannelMaxForDraft)}</span>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#e5ede6] pt-3 text-[11px] sm:grid-cols-3">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.1em] text-[#819087]">
                        Channel allocated
                      </p>
                      <p className="mt-0.5 font-semibold text-[#284435]">
                        {formatLkr(activeChannelCap)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.1em] text-[#819087]">
                        After this task
                      </p>
                      <p className="mt-0.5 font-semibold text-[#284435]">
                        {formatLkr(Math.max(0, activeChannelMaxForDraft - clampedDraftBudget))} left
                      </p>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <p className="text-[10px] uppercase tracking-[0.1em] text-[#819087]">
                        Overall available
                      </p>
                      <p className="mt-0.5 font-semibold text-[#284435]">
                        {formatLkr(availableBalance)}
                      </p>
                    </div>
                  </div>

                  {activeChannelMaxForDraft <= 0 && (
                    <p className="mt-2.5 text-[11px] leading-4 text-[#78877e]">
                      No remaining budget is allocated to {CHANNEL_META[draftChannel].label}. You can save this as a LKR 0 task or allocate more budget to {CHANNEL_META[draftChannel].label} in Recommended marketing channels.
                    </p>
                  )}
                </div>

                {formError && (
                  <p role="alert" className="text-[12px] font-medium text-[#b64c45]">
                    {formError}
                  </p>
                )}
              </div>

              <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#edf1ed] bg-[#fbfcfb] px-5 py-4 sm:px-6">
                <div>
                  {editingTaskId && (
                    <button
                      type="button"
                      onClick={handleDeleteTask}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#eed4d2] bg-white px-3.5 text-[12px] font-semibold text-[#b64c45] transition hover:bg-[#fdf5f4] cursor-pointer"
                    >
                      <Trash2 size={14} />
                      Delete
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="h-10 rounded-xl border border-[#d7e2da] bg-white px-4 text-[12px] font-semibold text-[#52665a] transition hover:bg-[#f5f8f5] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-10 rounded-xl bg-[#2f6b4f] px-5 text-[12px] font-semibold text-white transition hover:bg-[#24563f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2f6b4f] focus-visible:ring-offset-2 cursor-pointer"
                  >
                    {editingTaskId ? "Save changes" : "Add task"}
                  </button>
                </div>
              </footer>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
