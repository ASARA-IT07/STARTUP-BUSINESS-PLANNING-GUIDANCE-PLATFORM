import type { Evidence } from "@/legal/types/evidence";

// Keeps demo evidence details until the tab closes. File contents are not kept.
export const EVIDENCE_KEY = "legal.demo.evidence";

export function savedEvidence(): Evidence[] | null {
  try {
    return JSON.parse(
      globalThis.sessionStorage?.getItem(EVIDENCE_KEY) ?? "null",
    );
  } catch {
    return null;
  }
}

export function saveEvidence(rows: Evidence[]) {
  try {
    globalThis.sessionStorage?.setItem(EVIDENCE_KEY, JSON.stringify(rows));
  } catch {
    // Storage can be blocked; the change still holds until the page reloads.
  }
}
