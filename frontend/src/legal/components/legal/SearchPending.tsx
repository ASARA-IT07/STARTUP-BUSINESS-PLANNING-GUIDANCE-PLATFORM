import type { SourceVersion } from "@/legal/types/source";

// W6.6: published, but the assistant's background job has not finished.
export function SearchPending({ version }: { version: SourceVersion }) {
  if (!version.searchPending) return null;
  return (
    <p role="status" className="text-sm font-semibold text-danger">
      Not yet searchable by the assistant.
    </p>
  );
}
