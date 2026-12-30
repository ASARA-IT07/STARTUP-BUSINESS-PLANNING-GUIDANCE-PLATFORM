export type BudgetTier = "Starter" | "Growing" | "Expanded";

export type ChannelId =
  | "Facebook"
  | "Instagram"
  | "WhatsApp"
  | "Google Search"
  | "TikTok"
  | "YouTube";

export type ChannelAllocations = Record<ChannelId, number>;

export interface ChannelMeta {
  id: ChannelId;
  label: string;
  mark: string;
  color: string;
  background: string;
}

export interface ActionPlanTask {
  id: string;
  weekIndex: number;
  dayIndex: number;
  channel: ChannelId;
  title: string;
  description: string;
  budget: number;
  completed: boolean;
}

export const CHANNEL_META: Record<ChannelId, ChannelMeta> = {
  Facebook: {
    id: "Facebook",
    label: "Facebook",
    mark: "f",
    color: "#1877F2",
    background: "#EAF2FF",
  },
  Instagram: {
    id: "Instagram",
    label: "Instagram",
    mark: "◎",
    color: "#C13584",
    background: "#FFF0F7",
  },
  WhatsApp: {
    id: "WhatsApp",
    label: "WhatsApp Business",
    mark: "◉",
    color: "#168B5B",
    background: "#EAF7EF",
  },
  "Google Search": {
    id: "Google Search",
    label: "Google Search",
    mark: "G",
    color: "#4285F4",
    background: "#EEF4FF",
  },
  TikTok: {
    id: "TikTok",
    label: "TikTok",
    mark: "♪",
    color: "#222222",
    background: "#F0F1F3",
  },
  YouTube: {
    id: "YouTube",
    label: "YouTube",
    mark: "▶",
    color: "#D93025",
    background: "#FFF0EF",
  },
};

export const ALL_CHANNEL_IDS: ChannelId[] = [
  "Facebook",
  "Instagram",
  "WhatsApp",
  "Google Search",
  "TikTok",
  "YouTube",
];

export const CHANNELS_BY_TIER: Record<BudgetTier, ChannelId[]> = {
  Starter: ["Facebook", "Instagram", "WhatsApp", "Google Search"],
  Growing: ["Facebook", "Instagram", "WhatsApp", "Google Search"],
  Expanded: ["Facebook", "Instagram", "WhatsApp", "Google Search", "TikTok", "YouTube"],
};

export const CHANNEL_SHARES: Record<ChannelId, Record<BudgetTier, number>> = {
  Facebook: { Starter: 30, Growing: 28, Expanded: 22 },
  Instagram: { Starter: 25, Growing: 24, Expanded: 20 },
  WhatsApp: { Starter: 15, Growing: 16, Expanded: 12 },
  "Google Search": { Starter: 30, Growing: 32, Expanded: 34 },
  TikTok: { Starter: 0, Growing: 0, Expanded: 24 },
  YouTube: { Starter: 0, Growing: 0, Expanded: 24 },
};

export const EMPTY_ALLOCATIONS: ChannelAllocations = {
  Facebook: 0,
  Instagram: 0,
  WhatsApp: 0,
  "Google Search": 0,
  TikTok: 0,
  YouTube: 0,
};

export const CHANNEL_MIX_STORAGE_KEY = "asara-marketing-channel-mix-v1";
export const ALLOCATIONS_STORAGE_KEY = "asara-marketing-channel-allocations-v1";
export const ALLOCATED_BUDGET_STORAGE_KEY = "asara-marketing-allocated-budget-v1";
export const ALLOCATION_CHANGE_EVENT = "asara-marketing-allocation-change";

export const ACTION_PLAN_STORAGE_KEY = "asara-marketing-action-plan-v1";
export const ACTION_PLAN_CHANGE_EVENT = "asara-marketing-action-plan-change";

export function isChannelId(value: unknown): value is ChannelId {
  return typeof value === "string" && value in CHANNEL_META;
}

export function getBudgetTier(monthlyBudget: number): BudgetTier {
  return monthlyBudget >= 100_000
    ? "Expanded"
    : monthlyBudget >= 25_000
      ? "Growing"
      : "Starter";
}

export function formatLkr(value: number) {
  return `LKR ${Math.round(value).toLocaleString("en-LK")}`;
}

export function getSortedTierChannels(
  monthlyBudget: number,
  preferredChannels: string[]
): ChannelId[] {
  const tier = getBudgetTier(monthlyBudget);
  const recommended = [...CHANNELS_BY_TIER[tier]];
  const preferred = new Set(preferredChannels.filter(isChannelId));
  return recommended.sort(
    (a, b) => Number(preferred.has(b)) - Number(preferred.has(a))
  );
}

export function createDefaultAllocations(
  tier: BudgetTier,
  total: number
): ChannelAllocations {
  const result = { ...EMPTY_ALLOCATIONS };
  const channels = CHANNELS_BY_TIER[tier];
  const amount = Math.max(0, Math.floor(total));
  const totalWeight = channels.reduce((sum, id) => sum + CHANNEL_SHARES[id][tier], 0);
  let distributed = 0;
  channels.forEach((id, index) => {
    const value =
      index === channels.length - 1
        ? amount - distributed
        : Math.round((amount * CHANNEL_SHARES[id][tier]) / totalWeight);
    result[id] = value;
    distributed += value;
  });
  return result;
}

export function normaliseAllocations(value: unknown): ChannelAllocations {
  const result = { ...EMPTY_ALLOCATIONS };
  if (!value || typeof value !== "object") return result;
  const source = value as Record<string, unknown>;
  for (const id of ALL_CHANNEL_IDS) {
    if (typeof source[id] === "number" && Number.isFinite(source[id])) {
      result[id] = Math.max(0, Math.floor(source[id]));
    }
  }
  return result;
}

export function readStoredChannelAllocations(
  monthlyBudget: number,
  preferredChannels: string[]
): ChannelAllocations {
  const tier = getBudgetTier(monthlyBudget);
  const channelIds = getSortedTierChannels(monthlyBudget, preferredChannels);
  if (typeof window === "undefined") {
    return createDefaultAllocations(tier, monthlyBudget);
  }
  try {
    const savedMix = window.localStorage.getItem(CHANNEL_MIX_STORAGE_KEY);
    if (savedMix) {
      const parsed: unknown = JSON.parse(savedMix);
      if (parsed && typeof parsed === "object") {
        const record = parsed as { budget?: unknown; allocations?: unknown };
        if (record.budget === monthlyBudget && record.allocations) {
          const candidate = normaliseAllocations(record.allocations);
          const sum = channelIds.reduce((acc, id) => acc + candidate[id], 0);
          if (sum <= monthlyBudget) return candidate;
        }
      }
    }

    const storedTotal = window.localStorage.getItem(ALLOCATED_BUDGET_STORAGE_KEY);
    if (storedTotal !== null && Number.isFinite(Number(storedTotal))) {
      const targetTotal = Math.max(0, Math.min(monthlyBudget, Number(storedTotal)));
      return createDefaultAllocations(tier, targetTotal);
    }

    const legacy = window.localStorage.getItem(ALLOCATIONS_STORAGE_KEY);
    if (legacy) {
      const parsedLegacy = normaliseAllocations(JSON.parse(legacy));
      const legacySum = channelIds.reduce((acc, id) => acc + parsedLegacy[id], 0);
      if (legacySum > 0 && legacySum <= monthlyBudget) return parsedLegacy;
    }
  } catch {
    // Fall back to default tier allocations.
  }
  return createDefaultAllocations(tier, monthlyBudget);
}

export function parseActionPlanTasks(raw: string): ActionPlanTask[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const fallbackDays = [0, 2, 4, 1, 3, 5, 6];
    return parsed
      .filter((item): item is Omit<ActionPlanTask, "dayIndex"> & { dayIndex?: unknown } => {
        if (!item || typeof item !== "object") return false;
        const record = item as Record<string, unknown>;
        return (
          typeof record.id === "string" &&
          typeof record.weekIndex === "number" &&
          Number.isInteger(record.weekIndex) &&
          record.weekIndex >= 0 &&
          record.weekIndex <= 3 &&
          isChannelId(record.channel) &&
          typeof record.title === "string" &&
          typeof record.description === "string" &&
          typeof record.budget === "number" &&
          Number.isFinite(record.budget) &&
          record.budget >= 0 &&
          typeof record.completed === "boolean"
        );
      })
      .map((item, idx) => ({
        ...item,
        dayIndex:
          typeof item.dayIndex === "number" &&
          Number.isInteger(item.dayIndex) &&
          item.dayIndex >= 0 &&
          item.dayIndex <= 6
            ? item.dayIndex
            : fallbackDays[idx % fallbackDays.length],
        budget: Math.floor(item.budget),
      }));
  } catch {
    return [];
  }
}

export function getCompletedTasksSpendFromRaw(raw: string): number {
  return parseActionPlanTasks(raw).reduce(
    (sum, task) => (task.completed ? sum + task.budget : sum),
    0
  );
}
