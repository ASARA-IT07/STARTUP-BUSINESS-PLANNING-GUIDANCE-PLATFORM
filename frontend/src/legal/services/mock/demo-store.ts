// Keeps demo changes until the tab closes, so a reload does not undo them.
export function savedRows<T>(key: string): T[] | null {
  try {
    return JSON.parse(globalThis.sessionStorage?.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

export function saveRows(key: string, rows: unknown[]) {
  try {
    globalThis.sessionStorage?.setItem(key, JSON.stringify(rows));
  } catch {
    // Storage can be blocked; the change still holds until the page reloads.
  }
}
