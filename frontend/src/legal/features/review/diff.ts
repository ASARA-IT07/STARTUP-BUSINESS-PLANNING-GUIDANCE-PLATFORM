import type { Provision } from "@/legal/types/source";

export interface Change {
  type: "Added" | "Changed" | "Removed";
  before: Provision | null;
  after: Provision | null;
}

// Entries are the same one when they share a kind and number.
const key = (p: Provision) => `${p.kind} ${p.number.trim().toLowerCase()}`;

export function diffProvisions(
  before: Provision[],
  after: Provision[],
): Change[] {
  const old = new Map(before.map((p) => [key(p), p]));
  const changes: Change[] = [];
  for (const p of [...after].sort((a, b) => a.order - b.order)) {
    const match = old.get(key(p));
    old.delete(key(p));
    if (!match) changes.push({ type: "Added", before: null, after: p });
    else if (match.heading !== p.heading || match.text !== p.text)
      changes.push({ type: "Changed", before: match, after: p });
  }
  for (const p of old.values())
    changes.push({ type: "Removed", before: p, after: null });
  return changes;
}
