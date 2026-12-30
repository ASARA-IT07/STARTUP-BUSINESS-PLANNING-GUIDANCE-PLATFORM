"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { DemoRibbon } from "@/legal/components/legal/DemoRibbon";
import { Button } from "@/legal/components/ui/Button";
import { Card } from "@/legal/components/ui/Card";
import { KeyValueList, Timeline } from "@/legal/components/ui/data";
import { PageHeader, SplitPane } from "@/legal/components/ui/layout";
import { ConfirmDialog, Modal } from "@/legal/components/ui/overlays";
import { QueryState } from "@/legal/components/ui/QueryState";
import { EmptyState } from "@/legal/components/ui/states";
import { useToast } from "@/legal/components/ui/Toast";
import { useChecklist } from "@/legal/features/checklist/queries";
import {
  DetailsFields,
  EvidenceFile,
  formValues,
  toDetails,
} from "@/legal/features/evidence/fields";
import { Preview } from "@/legal/features/evidence/Preview";
import {
  useEvidence,
  useEvidenceChange,
  type EvidenceChange,
} from "@/legal/features/evidence/queries";
import {
  detailsSchema,
  fileError,
  latestVersion,
} from "@/legal/features/evidence/rules";
import { NotFoundError } from "@/legal/services/errors";
import type { Evidence } from "@/legal/types/evidence";
import type { EvidenceRule } from "@/legal/types/requirement";

const LINK = "font-semibold text-brand-text underline";

function EditForm({
  evidence,
  rules,
  pending,
  onSave,
}: {
  evidence: Evidence;
  rules: EvidenceRule[];
  pending: boolean;
  onSave: (change: EvidenceChange) => void;
}) {
  const form = useForm({
    resolver: zodResolver(detailsSchema),
    defaultValues: formValues(evidence),
  });
  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={form.handleSubmit((values) =>
        onSave({ type: "update", details: toDetails(values) }),
      )}
    >
      <DetailsFields form={form} rules={rules} />
      <Button type="submit" disabled={pending}>
        Save changes
      </Button>
    </form>
  );
}

function Detail({ evidence }: { evidence: Evidence }) {
  const [viewing, setViewing] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [problem, setProblem] = useState<string>();
  const change = useEvidenceChange(evidence.id);
  const checklist = useChecklist();
  const router = useRouter();
  const toast = useToast();
  const latest = latestVersion(evidence);
  const version = evidence.versions.find((v) => v.id === viewing) ?? latest;
  const requirement = checklist.data?.find(
    (e) => e.item.id === evidence.checklistItemId,
  )?.requirement;

  const run = (next: EvidenceChange, done: string) =>
    change.mutate(next, {
      onSuccess: () => {
        toast(done);
        setEditing(false);
        setReplacing(false);
        setViewing(null);
        if (next.type === "delete") router.push("/legal/evidence");
      },
      onError: (error) => toast(error.message),
    });

  return (
    <>
      <PageHeader
        title={evidence.title}
        description={requirement?.title}
        actions={evidence.isDemo && <DemoRibbon />}
      />
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => setEditing(true)}>
          Edit details
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setProblem(undefined);
            setReplacing(true);
          }}
        >
          Replace file
        </Button>
        <Button variant="danger" onClick={() => setDeleting(true)}>
          Delete
        </Button>
      </div>
      <SplitPane
        main={
          <div className="space-y-4">
            <Card title={`File preview: version ${version.versionNo}`}>
              <Preview evidenceId={evidence.id} version={version} />
            </Card>
            <Card title="Details">
              <KeyValueList
                items={[
                  {
                    label: "Proves",
                    value:
                      requirement?.evidenceRules.find(
                        (r) => r.id === evidence.ruleId,
                      )?.description ?? "No longer asked for",
                  },
                  { label: "Category", value: evidence.category },
                  {
                    label: "Reference number",
                    value: evidence.referenceNo || "–",
                  },
                  { label: "Issue date", value: evidence.issueDate || "–" },
                  { label: "Expiry date", value: evidence.expiryDate ?? "–" },
                  { label: "Description", value: evidence.description || "–" },
                  {
                    label: "Requirement",
                    value: requirement ? (
                      <Link
                        href={`/legal/checklist/${requirement.id}`}
                        className={LINK}
                      >
                        {requirement.title}
                      </Link>
                    ) : (
                      "–"
                    ),
                  },
                ]}
              />
            </Card>
          </div>
        }
        side={
          <div className="space-y-4">
            <Card title="Versions">
              <ul className="space-y-2 text-sm">
                {[...evidence.versions].reverse().map((v) => (
                  <li key={v.id}>
                    <button
                      type="button"
                      aria-pressed={v.id === version.id}
                      onClick={() => setViewing(v.id)}
                      className={`w-full rounded-xl border px-3 py-2 text-left ${v.id === version.id ? "border-brand bg-tint" : "border-line-soft"}`}
                    >
                      <span className="block font-semibold text-heading">
                        Version {v.versionNo}
                        {v.id === latest.id ? " (current)" : " (replaced)"}
                      </span>
                      <span className="block break-all">{v.fileName}</span>
                      <span className="block text-xs text-muted">
                        {Math.max(1, Math.round(v.sizeBytes / 1024))} KB,
                        uploaded {v.uploadedAt.slice(0, 10)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
            <Card title="History">
              <Timeline
                items={evidence.history.map((h) => ({
                  id: h.id,
                  title: h.text,
                  detail: h.at.slice(0, 10),
                }))}
              />
            </Card>
          </div>
        }
      />
      <Modal
        open={editing}
        onClose={() => setEditing(false)}
        title="Edit details"
      >
        {editing && (
          <EditForm
            evidence={evidence}
            rules={requirement?.evidenceRules ?? []}
            pending={change.isPending}
            onSave={(next) => run(next, "Changes saved")}
          />
        )}
      </Modal>
      <Modal
        open={replacing}
        onClose={() => setReplacing(false)}
        title="Replace file"
      >
        <p className="mb-3 text-sm">The current file stays under Versions.</p>
        <EvidenceFile
          label="New file"
          error={problem}
          onFile={(file) => {
            const error = fileError(file);
            if (error) setProblem(error);
            else run({ type: "replace", file }, "File replaced");
          }}
        />
      </Modal>
      {deleting && (
        <ConfirmDialog
          open
          onClose={() => setDeleting(false)}
          title="Delete this evidence?"
          message="The record and all its file versions are removed for good."
          confirmLabel="Delete"
          onConfirm={() => run({ type: "delete" }, "Evidence deleted")}
        />
      )}
    </>
  );
}

export function EvidenceDetail({ evidenceId }: { evidenceId: string }) {
  const query = useEvidence(evidenceId);
  return (
    <>
      <p className="text-sm">
        <Link href="/legal/evidence" className={LINK}>
          Back to evidence
        </Link>
      </p>
      {query.error instanceof NotFoundError ? (
        <EmptyState
          title="Evidence not found"
          message="It does not belong to this business, or it was deleted."
        />
      ) : (
        <QueryState query={query}>
          {(evidence) => <Detail evidence={evidence} />}
        </QueryState>
      )}
    </>
  );
}
