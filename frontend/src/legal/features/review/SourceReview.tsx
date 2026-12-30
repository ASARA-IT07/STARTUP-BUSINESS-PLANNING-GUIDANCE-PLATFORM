"use client";

import { useEffect, useRef, useState } from "react";
import { SourceStatusBadge } from "@/legal/components/legal/badges";
import { DemoRibbon } from "@/legal/components/legal/DemoRibbon";
import { Badge } from "@/legal/components/ui/Badge";
import { Button } from "@/legal/components/ui/Button";
import { Card } from "@/legal/components/ui/Card";
import { KeyValueList } from "@/legal/components/ui/data";
import { DatePicker, Select } from "@/legal/components/ui/fields";
import { PageHeader } from "@/legal/components/ui/layout";
import { ConfirmDialog } from "@/legal/components/ui/overlays";
import { QueryState } from "@/legal/components/ui/QueryState";
import { EmptyState } from "@/legal/components/ui/states";
import { Back } from "@/legal/features/curator/parts";
import { provisionName } from "@/legal/features/knowledge/reading";
import { CommentDialog } from "@/legal/features/review/CommentDialog";
import { diffProvisions } from "@/legal/features/review/diff";
import {
  useReviewAction,
  useVersionReview,
} from "@/legal/features/review/queries";
import { todayIso } from "@/legal/lib/dates";
import { FileButton } from "@/legal/components/legal/FileButton";
import { SearchPending } from "@/legal/components/legal/SearchPending";
import { services } from "@/legal/services";
import { NotFoundError } from "@/legal/services/errors";
import type { PublishChoice, VersionReview } from "@/legal/types/review";
import type { Provision } from "@/legal/types/source";

function Changes({ review }: { review: VersionReview }) {
  // Nothing to compare once this version is itself the published one.
  if (review.version.status === "Published") return null;
  if (!review.live) {
    return (
      <Card title="Changes">
        <p className="text-sm text-muted">
          There is no published version to compare with.
        </p>
      </Card>
    );
  }
  const changes = diffProvisions(review.live.provisions, review.provisions);
  return (
    <Card title={`Changes from version ${review.live.version.versionNo}`}>
      {changes.length === 0 ? (
        <p className="text-sm text-muted">The wording is the same.</p>
      ) : (
        <ul className="space-y-3 text-sm break-words">
          {changes.map((c) => {
            const entry = (c.after ?? c.before) as Provision;
            return (
              <li key={entry.id} className="space-y-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  <Badge tone={c.type === "Removed" ? "warning" : "success"}>
                    {c.type}
                  </Badge>
                  {provisionName(entry)}
                </p>
                {c.before && (
                  <p className="text-muted">Before: {c.before.text}</p>
                )}
                {c.after && <p>After: {c.after.text}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function PublishForm({
  pending,
  hasLive,
  onPublish,
}: {
  pending: boolean;
  hasLive: boolean;
  onPublish: (choice: PublishChoice) => void;
}) {
  const [effectiveFrom, setDate] = useState(todayIso());
  const [previous, setPrevious] =
    useState<PublishChoice["previous"]>("Superseded");
  const [confirm, setConfirm] = useState(false);
  const future = effectiveFrom > todayIso();
  return (
    <Card title="Publish">
      <div className="grid gap-3 sm:grid-cols-2">
        <DatePicker
          label="Effective from"
          value={effectiveFrom}
          max={todayIso()}
          onChange={(event) => setDate(event.target.value)}
          error={future ? "The date cannot be in the future." : undefined}
        />
        {hasLive && (
          <Select
            label="The old version becomes"
            value={previous}
            options={[
              { value: "Superseded", label: "Superseded" },
              { value: "Archived", label: "Archived" },
            ]}
            onChange={(event) =>
              setPrevious(event.target.value as PublishChoice["previous"])
            }
          />
        )}
      </div>
      <div className="mt-3">
        <Button
          disabled={pending || future || !effectiveFrom}
          onClick={() => setConfirm(true)}
        >
          Publish
        </Button>
      </div>
      {confirm && (
        <ConfirmDialog
          open
          onClose={() => setConfirm(false)}
          title="Publish this version?"
          message="Owners and the assistant will use it, and checklists are updated."
          confirmLabel="Publish"
          onConfirm={() => onPublish({ effectiveFrom, previous })}
        />
      )}
    </Card>
  );
}

function Review({ review }: { review: VersionReview }) {
  const { source, version, provisions, requirements, own } = review;
  const action = useReviewAction();
  const [dialog, setDialog] = useState<"return" | "archive" | null>(null);
  // Opening a submitted version marks it "In review", once.
  const started = useRef(false);
  const { run } = action;
  useEffect(() => {
    if (own || version.status !== "Submitted" || started.current) return;
    started.current = true;
    run(() => services.review.startReview(version.id), "");
  }, [own, version.id, version.status, run]);

  const status = version.status;
  return (
    <>
      <PageHeader
        title={source.title}
        description={`Version ${version.versionNo} · revision ${version.revision}`}
        actions={
          <>
            <DemoRibbon />
            <SourceStatusBadge status={status} />
          </>
        }
      />
      {own && (
        <p className="text-sm font-semibold text-danger">
          You submitted this, so someone else must review it.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {status === "In review" && (
          <Button
            disabled={own || action.pending}
            onClick={() =>
              action.run(
                () => services.review.approveVersion(version.id),
                "Approved",
              )
            }
          >
            Approve
          </Button>
        )}
        {(status === "In review" || status === "Approved") && (
          <Button
            variant="secondary"
            disabled={own || action.pending}
            onClick={() => setDialog("return")}
          >
            Return
          </Button>
        )}
        {status === "Published" && (
          <Button
            variant="secondary"
            disabled={own || action.pending}
            onClick={() => setDialog("archive")}
          >
            Archive
          </Button>
        )}
      </div>
      <SearchPending version={version} />
      {status === "Approved" && !own && (
        <PublishForm
          pending={action.pending}
          hasLive={review.live !== null}
          onPublish={(choice) =>
            action.run(
              () => services.review.publishVersion(version.id, choice),
              "Published",
            )
          }
        />
      )}
      <Card title="Source">
        <KeyValueList
          items={[
            { label: "Authority", value: source.authority },
            { label: "Reference", value: source.officialRef },
            { label: "Effective date", value: source.effectiveDate },
            { label: "Official file", value: source.fileName ?? "None" },
          ]}
        />
        <p className="mt-2 text-xs text-muted">
          Compare the wording below with the official file.
        </p>
        {source.fileName && (
          <FileButton
            label="Open official PDF"
            name={source.fileName}
            load={() => services.review.getVersionFile(version.id)}
          />
        )}
      </Card>
      <Changes review={review} />
      <Card title="Wording">
        <ul className="space-y-3 text-sm break-words">
          {provisions.map((p) => (
            <li key={p.id}>
              <p className="font-semibold">{provisionName(p)}</p>
              <p>{p.text}</p>
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Requirements">
        {requirements.length === 0 ? (
          <p className="text-sm text-muted">None in this version.</p>
        ) : (
          <ul className="space-y-3 text-sm break-words">
            {requirements.map((r) => (
              <li key={r.id}>
                <p className="font-semibold">{r.title}</p>
                <p>{r.explanation}</p>
                <p className="text-muted">
                  Applies when:{" "}
                  {r.applicabilityRule.allOf
                    .map((c) => `${c.fact} is ${c.equals}`)
                    .join(" and ") || "always"}
                </p>
                <p className="text-muted">
                  Evidence:{" "}
                  {r.evidenceRules.map((e) => e.description).join(", ") ||
                    "none"}
                </p>
                {r.dateRule && (
                  <p className="text-muted">
                    Due {r.dateRule.daysAfter} days after{" "}
                    {r.dateRule.anchorFact} ({r.dateRule.citation.label})
                  </p>
                )}
                <p className="text-muted">
                  Cites: {r.citations.map((c) => c.label).join("; ")}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {dialog && (
        <CommentDialog
          title={dialog === "return" ? "Return to curator" : "Archive version"}
          label={dialog === "return" ? "What must change?" : "Reason"}
          confirmLabel={dialog === "return" ? "Return version" : "Archive"}
          onClose={() => setDialog(null)}
          onConfirm={(comment) =>
            dialog === "return"
              ? action.run(
                  () => services.review.returnVersion(version.id, comment),
                  "Returned",
                )
              : action.run(
                  () => services.review.archiveVersion(version.id, comment),
                  "Archived",
                )
          }
        />
      )}
    </>
  );
}

export function SourceReview({ versionId }: { versionId: string }) {
  const query = useVersionReview(versionId);
  return (
    <>
      <Back href="/legal/review/sources" label="Back to the queue" />
      {query.error instanceof NotFoundError ? (
        <EmptyState
          title="Version not found"
          message="Drafts are not visible to administrators."
        />
      ) : (
        <QueryState query={query}>
          {(review) => <Review review={review} />}
        </QueryState>
      )}
    </>
  );
}
