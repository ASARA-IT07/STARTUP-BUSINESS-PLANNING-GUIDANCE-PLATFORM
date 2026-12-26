"use client";

import Link from "next/link";
import { useState } from "react";
import { SourceStatusBadge } from "@/legal/components/legal/badges";
import { DemoRibbon } from "@/legal/components/legal/DemoRibbon";
import { Button } from "@/legal/components/ui/Button";
import { Card } from "@/legal/components/ui/Card";
import { ConfirmDialog } from "@/legal/components/ui/overlays";
import { useCuratorAction } from "@/legal/features/curator/queries";
import { canEdit } from "@/legal/features/curator/rules";
import { services } from "@/legal/services";
import type { RequirementDraft } from "@/legal/types/curator";
import type { SourceVersion } from "@/legal/types/source";

export const LINK = "font-semibold text-brand-text underline";
export const BUTTON_LINK =
  "inline-flex min-h-10 items-center rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover";

export const versionPath = (sourceId: string, versionId: string) =>
  `/legal/curator/sources/${sourceId}/versions/${versionId}`;

export function Back({ href, label }: { href: string; label: string }) {
  return (
    <p className="text-sm">
      <Link href={href} className={LINK}>
        {label}
      </Link>
    </p>
  );
}

export function Badges({ version }: { version: SourceVersion }) {
  return (
    <>
      <DemoRibbon />
      <SourceStatusBadge status={version.status} />
    </>
  );
}

export function ReturnedNote({ comment }: { comment: string | null }) {
  if (!comment) return null;
  return (
    <Card title="Administrator comments">
      <p className="text-sm break-words">{comment}</p>
    </Card>
  );
}

// The requirements written for one version.
export function RequirementList({
  sourceId,
  version,
  requirements,
}: {
  sourceId: string;
  version: SourceVersion;
  requirements: RequirementDraft[];
}) {
  const action = useCuratorAction();
  const [removing, setRemoving] = useState<RequirementDraft | null>(null);
  const open = canEdit(version.status);
  const href = (id: string) =>
    `/legal/curator/requirements/${id}?source=${sourceId}&version=${version.id}`;
  const rows = requirements.filter((r) => r.versionId === version.id);

  return (
    <Card title={`Requirements in version ${version.versionNo}`}>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">None written for this version.</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {rows.map((r) => (
            <li
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-2"
            >
              <Link href={href(r.id)} className={LINK}>
                {r.title}
              </Link>
              {open && (
                <Button
                  variant="secondary"
                  aria-label={`Remove ${r.title}`}
                  onClick={() => setRemoving(r)}
                >
                  Remove
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {open && (
        <p className="mt-3">
          <Link href={href("new")} className={BUTTON_LINK}>
            Add requirement
          </Link>
        </p>
      )}
      {removing && (
        <ConfirmDialog
          open
          onClose={() => setRemoving(null)}
          title="Remove this requirement?"
          message={`"${removing.title}" is removed from this draft version.`}
          confirmLabel="Remove"
          onConfirm={() =>
            action.run(
              () => services.curator.deleteRequirement(removing.id),
              "Requirement removed",
            )
          }
        />
      )}
    </Card>
  );
}
