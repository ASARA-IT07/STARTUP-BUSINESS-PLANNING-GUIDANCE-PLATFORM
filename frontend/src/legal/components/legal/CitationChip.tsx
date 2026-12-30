import Link from "next/link";
import { citationPath } from "@/legal/features/knowledge/reading";
import type { Citation } from "@/legal/types/common";

export function CitationChip({ citation }: { citation: Citation }) {
  return (
    <Link
      href={citationPath(citation)}
      className="inline-flex rounded-full border border-line bg-field px-3 py-1 text-xs font-semibold text-heading hover:bg-tint"
    >
      {citation.label}
    </Link>
  );
}
