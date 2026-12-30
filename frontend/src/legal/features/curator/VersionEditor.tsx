"use client";

import { useState } from "react";
import { Button } from "@/legal/components/ui/Button";
import { Card } from "@/legal/components/ui/Card";
import { FileDropzone } from "@/legal/components/ui/FileDropzone";
import { Select, TextArea, TextField } from "@/legal/components/ui/fields";
import { PageHeader } from "@/legal/components/ui/layout";
import { ConfirmDialog } from "@/legal/components/ui/overlays";
import { QueryState } from "@/legal/components/ui/QueryState";
import { EmptyState } from "@/legal/components/ui/states";
import {
  Back,
  Badges,
  RequirementList,
  ReturnedNote,
} from "@/legal/features/curator/parts";
import {
  useCuratorAction,
  useCuratorSource,
} from "@/legal/features/curator/queries";
import { canEdit, officialFileError } from "@/legal/features/curator/rules";
import { provisionName } from "@/legal/features/knowledge/reading";
import { services } from "@/legal/services";
import { NotFoundError } from "@/legal/services/errors";
import type { CuratorSourceDetail } from "@/legal/types/curator";
import type { Provision, SourceVersion } from "@/legal/types/source";

function Structure({
  version,
  saved,
  onDirty,
}: {
  version: SourceVersion;
  saved: Provision[];
  onDirty: (dirty: boolean) => void;
}) {
  const [rows, setRows] = useState(saved);
  const [removing, setRemoving] = useState<Provision | null>(null);
  const action = useCuratorAction();
  const open = canEdit(version.status);
  const parts = rows.filter((p) => p.kind === "part");
  const change = (next: Provision[]) => {
    setRows(next);
    onDirty(true);
  };
  const update = (id: string, patch: Partial<Provision>) =>
    change(rows.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  const add = (kind: Provision["kind"]) =>
    change([
      ...rows,
      {
        id: `prov-${crypto.randomUUID()}`,
        versionId: version.id,
        parentId: kind === "section" ? (parts.at(-1)?.id ?? null) : null,
        kind,
        number: "",
        heading: "",
        text: "",
        order: rows.length,
        createdAt: version.updatedAt,
        updatedAt: version.updatedAt,
        createdBy: "demo-curator",
        isDemo: true,
      },
    ]);

  if (!open) {
    return (
      <Card title="Structure (locked)">
        <ul className="space-y-3 text-sm">
          {rows.map((p) => (
            <li key={p.id}>
              <p className="font-semibold">{provisionName(p)}</p>
              <p className="break-words">{p.text}</p>
            </li>
          ))}
        </ul>
      </Card>
    );
  }

  return (
    <Card title="Structure">
      <ul className="space-y-3">
        {rows.map((p, i) => {
          const name = `${p.kind === "part" ? "Part" : "Section"} ${i + 1}`;
          return (
            <li key={p.id}>
              <fieldset className="space-y-2 rounded-xl border border-line-soft p-3">
                <legend className="px-1 text-sm font-bold text-heading">
                  {name}
                </legend>
                <div className="grid gap-2 sm:grid-cols-[120px_1fr]">
                  <TextField
                    label="Number"
                    value={p.number}
                    onChange={(e) => update(p.id, { number: e.target.value })}
                  />
                  <TextField
                    label="Heading"
                    value={p.heading}
                    onChange={(e) => update(p.id, { heading: e.target.value })}
                  />
                </div>
                {p.kind === "section" && (
                  <>
                    <Select
                      label="In part"
                      value={p.parentId ?? ""}
                      onChange={(e) =>
                        update(p.id, { parentId: e.target.value || null })
                      }
                      options={[
                        { value: "", label: "None" },
                        ...parts.map((x) => ({
                          value: x.id,
                          label: provisionName(x),
                        })),
                      ]}
                    />
                    <TextArea
                      label="Official text"
                      value={p.text}
                      maxLength={4000}
                      onChange={(e) => update(p.id, { text: e.target.value })}
                    />
                  </>
                )}
                <Button
                  variant="secondary"
                  aria-label={`Remove ${name}`}
                  onClick={() => setRemoving(p)}
                >
                  Remove
                </Button>
              </fieldset>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => add("part")}>
          Add part
        </Button>
        <Button variant="secondary" onClick={() => add("section")}>
          Add section
        </Button>
        <Button
          disabled={action.pending}
          onClick={() =>
            action.run(
              () => services.curator.saveProvisions(version.id, rows),
              "Structure saved",
              () => onDirty(false),
            )
          }
        >
          Save structure
        </Button>
      </div>
      {removing && (
        <ConfirmDialog
          open
          onClose={() => setRemoving(null)}
          title="Remove this entry?"
          message="It is removed when you save the structure."
          confirmLabel="Remove"
          onConfirm={() =>
            change(
              rows
                .filter((p) => p.id !== removing.id)
                .map((p) =>
                  p.parentId === removing.id ? { ...p, parentId: null } : p,
                ),
            )
          }
        />
      )}
    </Card>
  );
}

function OfficialFile({
  version,
  fileName,
  action,
}: {
  version: SourceVersion;
  fileName: string | null;
  action: ReturnType<typeof useCuratorAction>;
}) {
  const [problem, setProblem] = useState<string>();
  return (
    <Card title="Official file">
      {canEdit(version.status) ? (
        <FileDropzone
          label="Official PDF"
          accept=".pdf"
          hint="Needed before you submit."
          fileName={fileName ?? ""}
          error={problem}
          onFile={(file) => {
            const error = officialFileError(file.name);
            setProblem(error ?? undefined);
            if (!error)
              action.run(
                () => services.curator.uploadVersionFile(version.id, file),
                "File uploaded",
              );
          }}
        />
      ) : (
        <p className="text-sm break-all">{fileName ?? "None"}</p>
      )}
      <p className="mt-2 text-xs text-muted">
        No text is read from the file. Type the official text below.
      </p>
    </Card>
  );
}

function Editor({
  detail,
  version,
}: {
  detail: CuratorSourceDetail;
  version: SourceVersion;
}) {
  const { source, provisions, requirements } = detail;
  const [dirty, setDirty] = useState(false);
  const [confirm, setConfirm] = useState<"submit" | "withdraw" | null>(null);
  const action = useCuratorAction();

  return (
    <>
      <PageHeader
        title={`Version ${version.versionNo}`}
        description={`${source.title} · revision ${version.revision}`}
        actions={<Badges version={version} />}
      />
      <ReturnedNote comment={version.comment} />
      <div className="flex flex-wrap items-center gap-3">
        {canEdit(version.status) && (
          <Button disabled={dirty} onClick={() => setConfirm("submit")}>
            Submit for review
          </Button>
        )}
        {version.status === "Submitted" && (
          <Button variant="secondary" onClick={() => setConfirm("withdraw")}>
            Withdraw
          </Button>
        )}
        {dirty && (
          <p className="text-sm text-danger">
            Save the structure before submitting.
          </p>
        )}
      </div>
      <OfficialFile
        version={version}
        fileName={source.fileName}
        action={action}
      />
      <Structure
        key={`${version.id}-${version.status}`}
        version={version}
        saved={provisions.filter((p) => p.versionId === version.id)}
        onDirty={setDirty}
      />
      <RequirementList
        sourceId={source.id}
        version={version}
        requirements={requirements}
      />
      {confirm && (
        <ConfirmDialog
          open
          onClose={() => setConfirm(null)}
          title={
            confirm === "submit"
              ? "Submit for review?"
              : "Withdraw this version?"
          }
          message={
            confirm === "submit"
              ? "The version and its requirements lock until an administrator returns it or you withdraw it."
              : "It goes back to draft and leaves the review queue."
          }
          confirmLabel={confirm === "submit" ? "Submit" : "Withdraw"}
          onConfirm={() =>
            confirm === "submit"
              ? action.run(
                  () => services.curator.submitVersion(version.id),
                  "Submitted for review",
                )
              : action.run(
                  () => services.curator.withdrawVersion(version.id),
                  "Withdrawn",
                )
          }
        />
      )}
    </>
  );
}

export function VersionEditor({
  sourceId,
  versionId,
}: {
  sourceId: string;
  versionId: string;
}) {
  const query = useCuratorSource(sourceId);
  return (
    <>
      <Back
        href={`/legal/curator/sources/${sourceId}`}
        label="Back to source"
      />
      {query.error instanceof NotFoundError ? (
        <EmptyState title="Source not found" message="It does not exist." />
      ) : (
        <QueryState query={query}>
          {(detail) => {
            const version = detail.versions.find((v) => v.id === versionId);
            return version ? (
              <Editor detail={detail} version={version} />
            ) : (
              <EmptyState
                title="Version not found"
                message="It does not belong to this source."
              />
            );
          }}
        </QueryState>
      )}
    </>
  );
}
