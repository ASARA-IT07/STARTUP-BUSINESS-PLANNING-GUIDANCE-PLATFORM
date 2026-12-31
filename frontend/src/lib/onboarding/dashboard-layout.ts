// The dashboard's block order, sizes and which blocks are hidden, saved per account.
// Saved in this browser until the backend's user_preferences.dashboard_layout is connected.
import { accountKey } from "./session";

export const BLOCKS = [
  { id: "profile", label: "Business profile", size: "full" },
  { id: "stats", label: "Headline numbers", size: "full" },
  { id: "tasks", label: "Starter tasks", size: "wide" },
  { id: "plan", label: "Launch plan", size: "narrow" },
  { id: "answers", label: "Answers reminder", size: "full" },
] as const;

export type BlockId = (typeof BLOCKS)[number]["id"];

/** Widths on wide screens, in columns of a 3-column grid. Smaller screens show one block per row. */
export const SIZES = [
  { id: "narrow", label: "Narrow", columns: 1 },
  { id: "wide", label: "Wide", columns: 2 },
  { id: "full", label: "Full", columns: 3 },
] as const;
export type BlockSize = (typeof SIZES)[number]["id"];

export type DashboardLayout = {
  order: BlockId[];
  hidden: BlockId[];
  sizes: Partial<Record<BlockId, BlockSize>>; // only blocks the user resized
};

const IDS: readonly BlockId[] = BLOCKS.map((b) => b.id);
const BASE = "asara-dashboard";

export const DEFAULT_LAYOUT: DashboardLayout = { order: [...IDS], hidden: [], sizes: {} };

export const blockInfo = (id: BlockId) => BLOCKS.find((b) => b.id === id)!;

const isBlockId = (value: unknown): value is BlockId => IDS.includes(value as BlockId);
const isSize = (value: unknown): value is BlockSize => SIZES.some((s) => s.id === value);

/** The block's width: the user's choice, or its default. */
export const sizeOf = (layout: DashboardLayout, id: BlockId): BlockSize => layout.sizes[id] ?? blockInfo(id).size;

export const sizeFromColumns = (columns: number): BlockSize =>
  SIZES.find((s) => s.columns === Math.min(3, Math.max(1, columns)))!.id;

/** Keeps a saved layout valid: unknown blocks dropped, new blocks added at the end. */
function clean(saved: Partial<DashboardLayout>): DashboardLayout {
  const order = Array.isArray(saved.order) ? [...new Set(saved.order.filter(isBlockId))] : [];
  for (const id of IDS) if (!order.includes(id)) order.push(id);
  const hidden = Array.isArray(saved.hidden) ? [...new Set(saved.hidden.filter(isBlockId))] : [];
  const sizes: DashboardLayout["sizes"] = {};
  if (saved.sizes && typeof saved.sizes === "object") {
    for (const [id, size] of Object.entries(saved.sizes)) {
      if (isBlockId(id) && isSize(size) && size !== blockInfo(id).size) sizes[id] = size;
    }
  }
  return { order, hidden, sizes };
}

export function loadLayout(): DashboardLayout {
  try {
    const key = accountKey(BASE);
    const raw = key ? window.localStorage.getItem(key) : null;
    return raw ? clean(JSON.parse(raw)) : DEFAULT_LAYOUT;
  } catch {
    return DEFAULT_LAYOUT;
  }
}

export function saveLayout(layout: DashboardLayout) {
  try {
    const key = accountKey(BASE);
    if (key) window.localStorage.setItem(key, JSON.stringify(layout));
  } catch {
    // Storage unavailable: the layout lasts until the page closes.
  }
}

export const isDefaultLayout = (layout: DashboardLayout) =>
  layout.hidden.length === 0 &&
  layout.order.every((id, i) => id === IDS[i]) &&
  IDS.every((id) => sizeOf(layout, id) === blockInfo(id).size);

/** A copy of the layout with one block's width changed (default widths aren't stored). */
export function withSize(layout: DashboardLayout, id: BlockId, size: BlockSize): DashboardLayout {
  const sizes = { ...layout.sizes };
  if (size === blockInfo(id).size) delete sizes[id];
  else sizes[id] = size;
  return { ...layout, sizes };
}
