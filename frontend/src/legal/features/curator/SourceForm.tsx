"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/legal/components/ui/Button";
import { FileDropzone } from "@/legal/components/ui/FileDropzone";
import { DatePicker, Select, TextField } from "@/legal/components/ui/fields";
import { PageHeader } from "@/legal/components/ui/layout";
import { Back } from "@/legal/features/curator/parts";
import { useCuratorAction } from "@/legal/features/curator/queries";
import {
  officialFileError,
  SOURCE_TYPES,
  sourceSchema,
  type SourceForm as Values,
} from "@/legal/features/curator/rules";
import { services } from "@/legal/services";
import type { LegalSource } from "@/legal/types/source";

export function SourceFields({
  source,
  pending,
  onSave,
}: {
  source?: LegalSource;
  pending: boolean;
  onSave: (values: Values) => void;
}) {
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(sourceSchema),
    defaultValues: {
      title: source?.title ?? "",
      type: source?.type ?? "Act",
      authority: source?.authority ?? "",
      officialRef: source?.officialRef ?? "",
      officialUrl: source?.officialUrl ?? "",
      enactmentDate: source?.enactmentDate ?? "",
      effectiveDate: source?.effectiveDate ?? "",
      category: source?.category ?? "",
    },
  });
  const errors = formState.errors;
  return (
    <form noValidate className="space-y-3" onSubmit={handleSubmit(onSave)}>
      <TextField
        label="Title"
        {...register("title")}
        error={errors.title?.message}
      />
      <Select
        label="Type"
        options={SOURCE_TYPES.map((t) => ({ value: t, label: t }))}
        {...register("type")}
      />
      <TextField
        label="Issuing authority"
        {...register("authority")}
        error={errors.authority?.message}
      />
      <TextField
        label="Official reference number"
        {...register("officialRef")}
        error={errors.officialRef?.message}
      />
      <TextField
        label="Official web address (optional)"
        type="url"
        {...register("officialUrl")}
        error={errors.officialUrl?.message}
      />
      <TextField
        label="Category"
        {...register("category")}
        error={errors.category?.message}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <DatePicker
          label="Enactment date (optional)"
          {...register("enactmentDate")}
        />
        <DatePicker
          label="Effective date"
          {...register("effectiveDate")}
          error={errors.effectiveDate?.message}
        />
      </div>
      <Button type="submit" disabled={pending}>
        Save source
      </Button>
    </form>
  );
}

export function NewSource() {
  const router = useRouter();
  const action = useCuratorAction();
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string>();
  return (
    <>
      <Back href="/legal/curator/sources" label="Back to sources" />
      <PageHeader title="New source" />
      <div className="max-w-2xl space-y-3">
        <FileDropzone
          label="Official file"
          accept=".pdf"
          hint="PDF. No text is read from it: type the official text yourself."
          fileName={file?.name ?? ""}
          error={problem}
          onFile={(chosen) => {
            const error = officialFileError(chosen.name);
            setProblem(error ?? undefined);
            setFile(error ? null : chosen);
          }}
        />
        <SourceFields
          pending={action.pending}
          onSave={(values) => {
            if (!file) {
              setProblem("Upload the official PDF.");
              return;
            }
            action.run(
              () => services.curator.createSource(values, file),
              "Source created",
              (source) => router.push(`/legal/curator/sources/${source.id}`),
            );
          }}
        />
      </div>
    </>
  );
}
