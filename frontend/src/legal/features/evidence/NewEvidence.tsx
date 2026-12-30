"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { DemoRibbon } from "@/legal/components/legal/DemoRibbon";
import { Button } from "@/legal/components/ui/Button";
import { Card } from "@/legal/components/ui/Card";
import { Select } from "@/legal/components/ui/fields";
import { PageHeader } from "@/legal/components/ui/layout";
import { QueryState } from "@/legal/components/ui/QueryState";
import { EmptyState } from "@/legal/components/ui/states";
import { useToast } from "@/legal/components/ui/Toast";
import { useChecklist } from "@/legal/features/checklist/queries";
import { isApplicable } from "@/legal/features/checklist/summary";
import {
  DetailsFields,
  EvidenceFile,
  formValues,
  toDetails,
} from "@/legal/features/evidence/fields";
import { useCreateEvidence } from "@/legal/features/evidence/queries";
import { detailsSchema, fileError } from "@/legal/features/evidence/rules";
import type { ChecklistEntry } from "@/legal/types/requirement";

function Form({
  entries,
  requested,
}: {
  entries: ChecklistEntry[];
  requested?: string;
}) {
  const [requirementId, setRequirementId] = useState(
    entries.find((e) => e.requirement.id === requested)?.requirement.id ??
      entries[0].requirement.id,
  );
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string>();
  const form = useForm({
    resolver: zodResolver(detailsSchema),
    defaultValues: formValues(
      undefined,
      entries.find((e) => e.requirement.id === requirementId)?.requirement
        .evidenceRules[0]?.id,
    ),
  });
  const rules =
    entries.find((e) => e.requirement.id === requirementId)?.requirement
      .evidenceRules ?? [];
  const create = useCreateEvidence();
  const router = useRouter();
  const toast = useToast();
  const choose = (next: File) => {
    const error = fileError(next);
    setProblem(error ?? undefined);
    setFile(error ? null : next);
  };

  return (
    <form
      noValidate
      className="max-w-2xl space-y-3"
      onSubmit={(event) => {
        if (!file) setProblem((old) => old ?? "Choose a file.");
        void form.handleSubmit((values) => {
          if (!file) return;
          create.mutate(
            { requirementId, details: toDetails(values), file },
            {
              onSuccess: (evidence) => {
                toast("Evidence saved");
                router.push(`/legal/evidence/${evidence.id}`);
              },
              onError: (error) => toast(error.message),
            },
          );
        })(event);
      }}
    >
      <Card>
        <div className="space-y-3">
          <Select
            label="Requirement"
            value={requirementId}
            onChange={(event) => {
              const next = entries.find(
                (e) => e.requirement.id === event.target.value,
              );
              setRequirementId(event.target.value);
              form.setValue(
                "ruleId",
                next?.requirement.evidenceRules[0]?.id ?? "",
              );
            }}
            options={entries.map((e) => ({
              value: e.requirement.id,
              label: e.requirement.title,
            }))}
          />
          <EvidenceFile
            label="Evidence file"
            fileName={file?.name}
            error={problem}
            onFile={choose}
          />
          <DetailsFields form={form} rules={rules} />
          <p className="text-sm text-muted">
            Saving keeps this as your record. It does not complete the
            requirement.
          </p>
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? "Saving…" : "Save evidence"}
          </Button>
        </div>
      </Card>
    </form>
  );
}

export function NewEvidence({ requested }: { requested?: string }) {
  const checklist = useChecklist();
  return (
    <>
      <p className="text-sm">
        <Link
          href="/legal/evidence"
          className="font-semibold text-brand-text underline"
        >
          Back to evidence
        </Link>
      </p>
      <PageHeader title="Add evidence" actions={<DemoRibbon />} />
      <QueryState query={checklist}>
        {(all) => {
          const entries = all.filter(
            (e) => isApplicable(e) && e.requirement.evidenceRules.length > 0,
          );
          return entries.length === 0 ? (
            <EmptyState
              title="No requirement needs evidence"
              message="There is nothing to attach a file to for this business."
            />
          ) : (
            <Form entries={entries} requested={requested} />
          );
        }}
      </QueryState>
    </>
  );
}
