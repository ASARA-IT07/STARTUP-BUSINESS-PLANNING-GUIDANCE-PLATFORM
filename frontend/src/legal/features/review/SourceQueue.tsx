"use client";

import Link from "next/link";
import { useState } from "react";
import { SourceStatusBadge } from "@/legal/components/legal/badges";
import { DemoRibbon } from "@/legal/components/legal/DemoRibbon";
import { Button } from "@/legal/components/ui/Button";
import { Card } from "@/legal/components/ui/Card";
import { PageHeader } from "@/legal/components/ui/layout";
import { ConfirmDialog } from "@/legal/components/ui/overlays";
import { QueryState } from "@/legal/components/ui/QueryState";
import { LINK } from "@/legal/features/curator/parts";
import { CommentDialog } from "@/legal/features/review/CommentDialog";
import {
  useReviewAction,
  useSourceQueue,
} from "@/legal/features/review/queries";
import { FileButton } from "@/legal/components/legal/FileButton";
import { services } from "@/legal/services";
import type { QueuedVersion, SourceQueue as Queue } from "@/legal/types/review";
import type { DocumentTemplate } from "@/legal/types/template";

const OWN = "You submitted this";

function Versions({ title, rows }: { title: string; rows: QueuedVersion[] }) {
  return (
    <Card title={title}>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">Nothing here.</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {rows.map(({ source, version, own }) => (
            <li
              key={version.id}
              className="flex flex-wrap items-center justify-between gap-2"
            >
              {own ? (
                <span className="text-muted">
                  {source.title}, version {version.versionNo} · {OWN}
                </span>
              ) : (
                <Link
                  href={`/legal/review/sources/${version.id}`}
                  className={LINK}
                >
                  {source.title}, version {version.versionNo}
                </Link>
              )}
              <SourceStatusBadge status={version.status} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Templates({ rows }: { rows: Queue["templates"] }) {
  const action = useReviewAction();
  const [approving, setApproving] = useState<DocumentTemplate | null>(null);
  const [returning, setReturning] = useState<DocumentTemplate | null>(null);
  return (
    <Card title="Templates">
      {rows.length === 0 ? (
        <p className="text-sm text-muted">Nothing here.</p>
      ) : (
        <ul className="space-y-3 text-sm">
          {rows.map(({ template, own }) => (
            <li key={template.id} className="space-y-1">
              <p className="font-semibold break-words text-heading">
                {template.title}, version {template.versionNo}
              </p>
              <p className="break-all text-muted">
                {template.fileName} · {template.businessTypes.join(", ")}
                {own && ` · ${OWN}`}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  disabled={own || action.pending}
                  aria-label={`Approve ${template.title}`}
                  onClick={() => setApproving(template)}
                >
                  Approve
                </Button>
                <Button
                  variant="secondary"
                  disabled={own || action.pending}
                  aria-label={`Return ${template.title}`}
                  onClick={() => setReturning(template)}
                >
                  Return
                </Button>
                <FileButton
                  label="Open file"
                  name={template.fileName}
                  load={() => services.review.getTemplateFile(template.id)}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      {approving && (
        <ConfirmDialog
          open
          onClose={() => setApproving(null)}
          title="Approve this template?"
          message="Owners can download it straight away."
          confirmLabel="Approve"
          onConfirm={() =>
            action.run(
              () => services.review.approveTemplate(approving.id),
              "Template published",
            )
          }
        />
      )}
      {returning && (
        <CommentDialog
          title="Return this template"
          label="What must change?"
          confirmLabel="Return to curator"
          onClose={() => setReturning(null)}
          onConfirm={(comment) =>
            action.run(
              () => services.review.returnTemplate(returning.id, comment),
              "Returned",
            )
          }
        />
      )}
    </Card>
  );
}

function PublishedTemplates({ rows }: { rows: Queue["templates"] }) {
  const action = useReviewAction();
  const [archiving, setArchiving] = useState<DocumentTemplate | null>(null);
  return (
    <Card title="Published templates">
      {rows.length === 0 ? (
        <p className="text-sm text-muted">Nothing here.</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {rows.map(({ template, own }) => (
            <li
              key={template.id}
              className="flex flex-wrap items-center justify-between gap-2"
            >
              <span className="break-words">
                {template.title}, version {template.versionNo}
                {own && ` · ${OWN}`}
              </span>
              <Button
                variant="secondary"
                disabled={own || action.pending}
                aria-label={`Archive ${template.title}`}
                onClick={() => setArchiving(template)}
              >
                Archive
              </Button>
            </li>
          ))}
        </ul>
      )}
      {archiving && (
        <CommentDialog
          title="Archive this template"
          label="Reason"
          confirmLabel="Archive"
          onClose={() => setArchiving(null)}
          onConfirm={(reason) =>
            action.run(
              () => services.review.archiveTemplate(archiving.id, reason),
              "Template archived",
            )
          }
        />
      )}
    </Card>
  );
}

export function SourceQueue() {
  const queue = useSourceQueue();
  return (
    <>
      <PageHeader
        title="Source review"
        description="You cannot review your own submissions."
        actions={<DemoRibbon />}
      />
      <QueryState query={queue}>
        {({ waiting, templates, published, publishedTemplates }) => (
          <div className="space-y-4">
            <Versions title="Waiting for review" rows={waiting} />
            <Templates rows={templates} />
            <Versions title="Published" rows={published} />
            <PublishedTemplates rows={publishedTemplates} />
          </div>
        )}
      </QueryState>
    </>
  );
}
