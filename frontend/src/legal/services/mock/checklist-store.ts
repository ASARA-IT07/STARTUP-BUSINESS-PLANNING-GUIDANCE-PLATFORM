import type { ChecklistItem } from "@/legal/types/requirement";

// Keeps demo confirmations until the tab closes, so a reload does not undo them.
export const CHECKLIST_KEY = "legal.demo.checklist";

type Change = Pick<
  ChecklistItem,
  "status" | "completedAt" | "history" | "guidanceUpdated"
>;

function readAll(): Record<string, Change> {
  try {
    return JSON.parse(
      globalThis.sessionStorage?.getItem(CHECKLIST_KEY) ?? "{}",
    );
  } catch {
    return {};
  }
}

export function applySaved(items: ChecklistItem[]) {
  const saved = readAll();
  for (const item of items) Object.assign(item, saved[item.id]);
}

export function save(item: ChecklistItem) {
  const { id, status, completedAt, history, guidanceUpdated } = item;
  try {
    const change = { status, completedAt, history, guidanceUpdated };
    const all = { ...readAll(), [id]: change };
    globalThis.sessionStorage?.setItem(CHECKLIST_KEY, JSON.stringify(all));
  } catch {
    // Storage can be blocked; the change still holds until the page reloads.
  }
}
