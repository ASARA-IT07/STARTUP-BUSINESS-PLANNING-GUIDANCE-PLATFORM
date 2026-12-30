"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { Button } from "@/legal/components/ui/Button";
import { Card } from "@/legal/components/ui/Card";
import {
  Checkbox,
  Select,
  TextArea,
  TextField,
} from "@/legal/components/ui/fields";
import { PageHeader } from "@/legal/components/ui/layout";
import { QueryState } from "@/legal/components/ui/QueryState";
import { EmptyState } from "@/legal/components/ui/states";
import { Back, Badges, versionPath } from "@/legal/features/curator/parts";
import {
  useCuratorAction,
  useCuratorSource,
} from "@/legal/features/curator/queries";
import {
  ANCHOR_FACTS,
  canEdit,
  FACTS,
  requirementSchema,
} from "@/legal/features/curator/rules";
import { provisionName } from "@/legal/features/knowledge/reading";
import { services } from "@/legal/services";
import type { RequirementDraft } from "@/legal/types/curator";
import type { Provision, SourceVersion } from "@/legal/types/source";

const options = (values: string[]) =>
  values.map((value) => ({ value, label: value }));

function Form({
  sourceId,
  version,
  sections,
  draft,
}: {
  sourceId: string;
  version: SourceVersion;
  sections: Provision[];
  draft?: RequirementDraft;
}) {
  const { register, control, handleSubmit, formState } = useForm({
    resolver: zodResolver(requirementSchema),
    defaultValues: {
      title: draft?.title ?? "",
      category: draft?.category ?? "",
      explanation: draft?.explanation ?? "",
      conditions: draft?.applicabilityRule.allOf ?? [],
      evidence:
        draft?.evidenceRules.map(({ id, description, required }) => ({
          ruleId: id,
          description,
          required,
        })) ?? [],
      hasDate: Boolean(draft?.dateRule),
      daysAfter: String(draft?.dateRule?.daysAfter ?? ""),
      anchorFact: draft?.dateRule?.anchorFact ?? ANCHOR_FACTS[0],
      dateProvisionId: draft?.dateRule?.citation.provisionId ?? "",
      provisionIds: draft?.citations.map((c) => c.provisionId) ?? [],
    },
  });
  const conditions = useFieldArray({ control, name: "conditions" });
  const evidence = useFieldArray({ control, name: "evidence" });
  const hasDate = useWatch({ control, name: "hasDate" });
  const action = useCuratorAction();
  const router = useRouter();
  const errors = formState.errors;
  const open = canEdit(version.status);

  return (
    <form
      noValidate
      onSubmit={handleSubmit((v) =>
        action.run(
          () =>
            services.curator.saveRequirement(version.id, draft?.id ?? null, {
              title: v.title,
              category: v.category,
              explanation: v.explanation,
              applicabilityRule: { allOf: v.conditions },
              evidenceRules: v.evidence.map(({ ruleId, ...rule }) => ({
                ...rule,
                id: ruleId,
              })),
              dateRule: v.hasDate
                ? {
                    daysAfter: Number(v.daysAfter),
                    anchorFact: v.anchorFact,
                    provisionId: v.dateProvisionId,
                  }
                : null,
              provisionIds: v.provisionIds,
            }),
          "Requirement saved",
          () => router.push(versionPath(sourceId, version.id)),
        ),
      )}
    >
      {/* A locked version disables every control at once. */}
      <fieldset disabled={!open} className="max-w-3xl space-y-4">
        <Card title="In plain words">
          <div className="space-y-3">
            <TextField
              label="Title"
              {...register("title")}
              error={errors.title?.message}
            />
            <TextField
              label="Category"
              {...register("category")}
              error={errors.category?.message}
            />
            <TextArea
              label="Explanation"
              defaultValue={draft?.explanation}
              {...register("explanation")}
              error={errors.explanation?.message}
            />
          </div>
        </Card>

        <Card title="Applies when">
          <p className="mb-2 text-sm text-muted">
            Every condition must match. With none, it applies to everyone.
          </p>
          {conditions.fields.map((field, i) => (
            <div key={field.id} className="mb-2 flex flex-wrap items-end gap-2">
              <Select
                label="Business fact"
                options={options(FACTS)}
                {...register(`conditions.${i}.fact`)}
              />
              <TextField
                label="equals"
                {...register(`conditions.${i}.equals`)}
                error={errors.conditions?.[i]?.equals?.message}
              />
              <Button
                variant="secondary"
                aria-label={`Remove condition ${i + 1}`}
                onClick={() => conditions.remove(i)}
              >
                Remove
              </Button>
            </div>
          ))}
          <Button
            variant="secondary"
            onClick={() => conditions.append({ fact: FACTS[0], equals: "" })}
          >
            Add condition
          </Button>
        </Card>

        <Card title="Evidence needed">
          {evidence.fields.map((field, i) => (
            <div key={field.id} className="mb-2 flex flex-wrap items-end gap-2">
              <TextField
                label="Evidence"
                {...register(`evidence.${i}.description`)}
                error={errors.evidence?.[i]?.description?.message}
              />
              <Checkbox
                label="Required"
                {...register(`evidence.${i}.required`)}
              />
              <Button
                variant="secondary"
                aria-label={`Remove evidence ${i + 1}`}
                onClick={() => evidence.remove(i)}
              >
                Remove
              </Button>
            </div>
          ))}
          <Button
            variant="secondary"
            onClick={() => evidence.append({ description: "", required: true })}
          >
            Add evidence
          </Button>
        </Card>

        <Card title="Cited provisions">
          {sections.length === 0 ? (
            <p className="text-sm text-muted">
              Add and save a section in this version first.
            </p>
          ) : (
            sections.map((p) => (
              <Checkbox
                key={p.id}
                label={provisionName(p)}
                value={p.id}
                {...register("provisionIds")}
              />
            ))
          )}
          {errors.provisionIds && (
            <p role="alert" className="text-xs text-danger">
              {errors.provisionIds.message}
            </p>
          )}
        </Card>

        <Card title="Statutory date">
          <Checkbox
            label="This has a date set by law"
            {...register("hasDate")}
          />
          {hasDate && (
            <div className="mt-2 space-y-3">
              <TextField
                label="Days after"
                inputMode="numeric"
                {...register("daysAfter")}
                error={errors.daysAfter?.message}
              />
              <Select
                label="the business fact"
                options={options(ANCHOR_FACTS)}
                {...register("anchorFact")}
              />
              <Select
                label="Provision that sets the date"
                options={[
                  { value: "", label: "Choose" },
                  ...sections.map((p) => ({
                    value: p.id,
                    label: provisionName(p),
                  })),
                ]}
                {...register("dateProvisionId")}
                error={errors.dateProvisionId?.message}
              />
            </div>
          )}
        </Card>
        {open && (
          <Button type="submit" disabled={action.pending}>
            Save requirement
          </Button>
        )}
      </fieldset>
    </form>
  );
}

export function RequirementEditor({
  requirementId,
  sourceId,
  versionId,
}: {
  requirementId: string;
  sourceId: string;
  versionId: string;
}) {
  const query = useCuratorSource(sourceId);
  const missing = (
    <EmptyState
      title="Requirement not found"
      message="Open it from its source."
    />
  );
  return (
    <>
      <Back
        href={versionPath(sourceId, versionId)}
        label="Back to the version"
      />
      {query.error ? (
        missing
      ) : (
        <QueryState query={query}>
          {({ versions, provisions, requirements }) => {
            const version = versions.find((v) => v.id === versionId);
            const draft = requirements.find(
              (r) => r.id === requirementId && r.versionId === versionId,
            );
            if (!version || (!draft && requirementId !== "new")) return missing;
            return (
              <>
                <PageHeader
                  title={draft ? "Edit requirement" : "New requirement"}
                  description={`Version ${version.versionNo}`}
                  actions={<Badges version={version} />}
                />
                <Form
                  sourceId={sourceId}
                  version={version}
                  draft={draft}
                  sections={provisions.filter(
                    (p) => p.versionId === versionId && p.kind === "section",
                  )}
                />
              </>
            );
          }}
        </QueryState>
      )}
    </>
  );
}
