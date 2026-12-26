"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { QueryState } from "@/legal/components/ui/QueryState";
import { useEvidenceFile } from "@/legal/features/evidence/queries";
import type { EvidenceVersion } from "@/legal/types/evidence";

// Points an element at the file, and frees the address when the element goes.
const source =
  (blob: Blob, attribute: "src" | "href") => (element: Element | null) => {
    if (!element) return;
    const url = URL.createObjectURL(blob);
    element.setAttribute(attribute, url);
    return () => URL.revokeObjectURL(url);
  };

export function Preview({
  evidenceId,
  version,
}: {
  evidenceId: string;
  version: EvidenceVersion;
}) {
  const file = useEvidenceFile(evidenceId, version.id);
  return <FileView file={file} version={version} />;
}

export function FileView({
  file,
  version,
}: {
  file: UseQueryResult<Blob | null>;
  version: EvidenceVersion;
}) {
  const name = version.fileName.toLowerCase();
  return (
    <QueryState query={file}>
      {(blob) => {
        if (!blob) {
          return (
            <p className="text-sm text-muted">
              No preview. Sample records have no file, and the demo forgets
              uploaded files when the page reloads.
            </p>
          );
        }
        return (
          <div key={version.id} className="space-y-2">
            {/\.(png|jpe?g)$/.test(name) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                ref={source(blob, "src")}
                alt={`Preview of ${version.fileName}`}
                className="max-h-96 max-w-full rounded-lg border border-line-soft"
              />
            )}
            {name.endsWith(".pdf") && (
              <iframe
                ref={source(blob, "src")}
                title={`Preview of ${version.fileName}`}
                className="h-96 w-full rounded-lg border border-line-soft"
              />
            )}
            {name.endsWith(".docx") && (
              <p className="text-sm text-muted">
                DOCX files cannot be previewed. Download it to read it.
              </p>
            )}
            <a
              ref={source(blob, "href")}
              download={version.fileName}
              className="text-sm font-semibold text-brand-text underline"
            >
              Download {version.fileName}
            </a>
          </div>
        );
      }}
    </QueryState>
  );
}
