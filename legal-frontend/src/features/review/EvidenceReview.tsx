"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { StatusBadge } from "@/components/legal/badges";
import { DemoRibbon } from "@/components/legal/DemoRibbon";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { KeyValueList } from "@/components/ui/data";
import { PageHeader } from "@/components/ui/layout";
import { ConfirmDialog } from "@/components/ui/overlays";
import { QueryState } from "@/components/ui/QueryState";
import { EmptyState } from "@/components/ui/states";
import { useReviewSetting } from "@/context/review-setting";
import { Back } from "@/features/curator/parts";
import { FileView } from "@/features/evidence/Preview";
import { latestVersion } from "@/features/evidence/rules";
import { CommentDialog } from "@/features/review/CommentDialog";
import { ReviewOff } from "@/features/review/EvidenceQueue";
import {
  useEvidenceReview,
  useReviewAction,
  useReviewFile,
} from "@/features/review/queries";
import { services } from "@/services";
import { NotFoundError } from "@/services/errors";
import type { EvidenceReview as Detail } from "@/types/review";

function Review({ detail }: { detail: Detail }) {
  const { evidence, businessName, requirementTitle, rules } = detail;
  const version = latestVersion(evidence);
  const file = useReviewFile(evidence.id, version.id);
  const action = useReviewAction();
  const router = useRouter();
  const [dialog, setDialog] = useState<"accept" | "return" | null>(null);
  const back = () => router.push("/legal/review/evidence");

  return (
    <>
      <PageHeader
        title={evidence.title}
        description={`${businessName} · ${requirementTitle}`}
        actions={
          <>
            <DemoRibbon />
            <StatusBadge status="Under review" />
          </>
        }
      />
      <div className="flex flex-wrap gap-2">
        <Button disabled={action.pending} onClick={() => setDialog("accept")}>
          Accept
        </Button>
        <Button
          variant="secondary"
          disabled={action.pending}
          onClick={() => setDialog("return")}
        >
          Return
        </Button>
      </div>
      <Card title="The requirement asks for">
        <ul className="list-disc pl-5 text-sm">
          {rules.map((rule) => (
            <li key={rule.id}>
              {rule.description}
              {rule.required ? "" : " (optional)"}
              {rule.id === evidence.ruleId && (
                <strong> — this file is offered for it</strong>
              )}
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Details">
        <KeyValueList
          items={[
            { label: "Category", value: evidence.category },
            { label: "Reference", value: evidence.referenceNo || "–" },
            { label: "Issued", value: evidence.issueDate || "–" },
            { label: "Expires", value: evidence.expiryDate ?? "–" },
            { label: "Description", value: evidence.description || "–" },
            {
              label: "Submitted",
              value: version.submittedAt?.slice(0, 10) ?? "–",
            },
          ]}
        />
      </Card>
      <Card title="File">
        <p className="mb-2 text-sm break-all">{version.fileName}</p>
        <FileView file={file} version={version} />
      </Card>
      {dialog === "accept" && (
        <ConfirmDialog
          open
          onClose={() => setDialog(null)}
          title="Accept this evidence?"
          message="It will read “Accepted by Nova reviewer”."
          confirmLabel="Accept"
          onConfirm={() =>
            action.run(
              () => services.review.acceptEvidence(evidence.id),
              "Accepted",
              back,
            )
          }
        />
      )}
      {dialog === "return" && (
        <CommentDialog
          title="Return this evidence"
          label="What must the owner correct?"
          confirmLabel="Return to owner"
          onClose={() => setDialog(null)}
          onConfirm={(comment) =>
            action.run(
              () => services.review.returnEvidence(evidence.id, comment),
              "Returned",
              back,
            )
          }
        />
      )}
    </>
  );
}

function Open({ evidenceId }: { evidenceId: string }) {
  const query = useEvidenceReview(evidenceId);
  return query.error instanceof NotFoundError ? (
    <EmptyState
      title="Evidence not found"
      message="It is not waiting for review."
    />
  ) : (
    <QueryState query={query}>
      {(detail) => <Review detail={detail} />}
    </QueryState>
  );
}

export function EvidenceReview({ evidenceId }: { evidenceId: string }) {
  const { reviewOn } = useReviewSetting();
  return (
    <>
      <Back href="/legal/review/evidence" label="Back to the queue" />
      {reviewOn ? <Open evidenceId={evidenceId} /> : <ReviewOff />}
    </>
  );
}
