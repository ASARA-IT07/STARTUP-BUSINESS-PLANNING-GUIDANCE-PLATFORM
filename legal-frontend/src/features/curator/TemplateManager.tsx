"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { SourceStatusBadge } from "@/components/legal/badges";
import { DemoRibbon } from "@/components/legal/DemoRibbon";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FileDropzone } from "@/components/ui/FileDropzone";
import { Checkbox, Select, TextField } from "@/components/ui/fields";
import { PageHeader } from "@/components/ui/layout";
import { ConfirmDialog, Modal } from "@/components/ui/overlays";
import { QueryState } from "@/components/ui/QueryState";
import { useBusiness } from "@/context/BusinessContext";
import {
  useCuratorAction,
  useCuratorSources,
  useCuratorTemplates,
  useRequirementOptions,
} from "@/features/curator/queries";
import {
  canEdit,
  templateFileError,
  templateSchema,
} from "@/features/curator/rules";
import { services } from "@/services";
import type { DocumentTemplate } from "@/types/template";

function TemplateForm({
  template,
  onDone,
}: {
  template?: DocumentTemplate;
  onDone: () => void;
}) {
  const { businesses } = useBusiness();
  const sources = useCuratorSources();
  const requirements = useRequirementOptions();
  const action = useCuratorAction();
  const [fileName, setFileName] = useState(template?.fileName ?? "");
  const [problem, setProblem] = useState<string>();
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(templateSchema),
    defaultValues: {
      title: template?.title ?? "",
      sourceId: template?.sourceId ?? "",
      businessTypes: template?.businessTypes ?? [],
      requirementIds: template?.requirementIds ?? [],
    },
  });
  const errors = formState.errors;

  if (!sources.data || !requirements.data)
    return <p className="text-sm">Loading…</p>;

  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={handleSubmit((values) => {
        if (!fileName) {
          setProblem("Upload the template file.");
          return;
        }
        action.run(
          () =>
            services.curator.saveTemplate(
              template?.id ?? null,
              values,
              fileName,
            ),
          "Template saved",
          onDone,
        );
      })}
    >
      <FileDropzone
        label="Template file"
        accept=".pdf,.docx,.txt"
        hint="PDF, DOCX or TXT. The demo keeps the name only."
        fileName={fileName}
        error={problem}
        onFile={(file) => {
          const error = templateFileError(file.name);
          setProblem(error ?? undefined);
          if (!error) setFileName(file.name);
        }}
      />
      <TextField
        label="Title"
        {...register("title")}
        error={errors.title?.message}
      />
      <Select
        label="Source"
        options={[
          { value: "", label: "Choose" },
          ...sources.data.map(({ source }) => ({
            value: source.id,
            label: source.title,
          })),
        ]}
        {...register("sourceId")}
        error={errors.sourceId?.message}
      />
      <fieldset>
        <legend className="text-sm font-semibold text-heading">
          Business types
        </legend>
        {[...new Set(businesses.map((b) => b.type))].map((type) => (
          <Checkbox
            key={type}
            label={type}
            value={type}
            {...register("businessTypes")}
          />
        ))}
        {errors.businessTypes && (
          <p role="alert" className="text-xs text-danger">
            {errors.businessTypes.message}
          </p>
        )}
      </fieldset>
      <fieldset>
        <legend className="text-sm font-semibold text-heading">
          Helps with (optional)
        </legend>
        {requirements.data.map((requirement) => (
          <Checkbox
            key={requirement.id}
            label={requirement.title}
            value={requirement.id}
            {...register("requirementIds")}
          />
        ))}
      </fieldset>
      <Button type="submit" disabled={action.pending}>
        Save draft
      </Button>
    </form>
  );
}

export function TemplateManager() {
  const templates = useCuratorTemplates();
  const action = useCuratorAction();
  const [editing, setEditing] = useState<DocumentTemplate | "new" | null>(null);
  const [submitting, setSubmitting] = useState<DocumentTemplate | null>(null);

  return (
    <>
      <PageHeader
        title="Template manager"
        description="A template is shown to owners only after a reviewer publishes it."
        actions={
          <>
            <DemoRibbon />
            <Button onClick={() => setEditing("new")}>New template</Button>
          </>
        }
      />
      <QueryState query={templates}>
        {(rows) => (
          <ul className="space-y-3">
            {rows.map((t) => (
              <li key={t.id}>
                <Card>
                  <div className="space-y-2 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-bold break-words text-heading">
                        {t.title}, version {t.versionNo}
                      </h3>
                      <SourceStatusBadge status={t.status} />
                    </div>
                    <p className="break-all text-muted">
                      {t.fileName} · {t.businessTypes.join(", ")} ·{" "}
                      {t.versionDate}
                    </p>
                    {t.comment && <p>Reviewer: {t.comment}</p>}
                    <div className="flex flex-wrap gap-2">
                      {canEdit(t.status) && (
                        <>
                          <Button
                            variant="secondary"
                            aria-label={`Edit ${t.title}`}
                            onClick={() => setEditing(t)}
                          >
                            Edit
                          </Button>
                          <Button
                            aria-label={`Submit ${t.title}`}
                            onClick={() => setSubmitting(t)}
                          >
                            Submit
                          </Button>
                        </>
                      )}
                      {t.status === "Submitted" && (
                        <Button
                          variant="secondary"
                          aria-label={`Withdraw ${t.title}`}
                          onClick={() =>
                            action.run(
                              () => services.curator.withdrawTemplate(t.id),
                              "Withdrawn",
                            )
                          }
                        >
                          Withdraw
                        </Button>
                      )}
                      {t.status === "Published" &&
                        !rows.some(
                          (x) =>
                            x.replacesId === t.id && x.status !== "Published",
                        ) && (
                          <Button
                            variant="secondary"
                            aria-label={`New version of ${t.title}`}
                            onClick={() =>
                              action.run(
                                () => services.curator.newTemplateVersion(t.id),
                                "New version started",
                                setEditing,
                              )
                            }
                          >
                            New version
                          </Button>
                        )}
                    </div>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "New template" : "Edit template"}
      >
        {editing !== null && (
          <TemplateForm
            template={editing === "new" ? undefined : editing}
            onDone={() => setEditing(null)}
          />
        )}
      </Modal>
      {submitting && (
        <ConfirmDialog
          open
          onClose={() => setSubmitting(null)}
          title="Submit for review?"
          message="The template locks until a reviewer returns it or you withdraw it."
          confirmLabel="Submit"
          onConfirm={() =>
            action.run(
              () => services.curator.submitTemplate(submitting.id),
              "Submitted for review",
            )
          }
        />
      )}
    </>
  );
}
