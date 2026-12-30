"use client";

import type { UseFormReturn } from "react-hook-form";
import { FileDropzone } from "@/legal/components/ui/FileDropzone";
import {
  DatePicker,
  Select,
  TextArea,
  TextField,
} from "@/legal/components/ui/fields";
import type { DetailsForm } from "@/legal/features/evidence/rules";
import {
  EVIDENCE_CATEGORIES,
  type Evidence,
  type EvidenceDetails,
} from "@/legal/types/evidence";
import type { EvidenceRule } from "@/legal/types/requirement";

export const formValues = (evidence?: Evidence, ruleId = ""): DetailsForm => ({
  ruleId: evidence?.ruleId ?? ruleId,
  title: evidence?.title ?? "",
  description: evidence?.description ?? "",
  category: evidence?.category ?? EVIDENCE_CATEGORIES[0],
  referenceNo: evidence?.referenceNo ?? "",
  issueDate: evidence?.issueDate ?? "",
  expiryDate: evidence?.expiryDate ?? "",
});

export const toDetails = (form: DetailsForm): EvidenceDetails => ({
  ...form,
  expiryDate: form.expiryDate || null,
});

export function DetailsFields({
  form,
  rules,
}: {
  form: UseFormReturn<DetailsForm>;
  rules: EvidenceRule[];
}) {
  const { register, formState } = form;
  const errors = formState.errors;
  return (
    <div className="space-y-3">
      <Select
        label="What this proves"
        options={rules.map((r) => ({
          value: r.id,
          label: `${r.description} (${r.required ? "required" : "optional"})`,
        }))}
        {...register("ruleId")}
        error={errors.ruleId?.message}
      />
      <TextField
        label="Title"
        {...register("title")}
        error={errors.title?.message}
      />
      <Select
        label="Category"
        options={EVIDENCE_CATEGORIES.map((c) => ({ value: c, label: c }))}
        {...register("category")}
        error={errors.category?.message}
      />
      <TextField
        label="Reference number (optional)"
        {...register("referenceNo")}
        error={errors.referenceNo?.message}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <DatePicker
          label="Issue date (optional)"
          {...register("issueDate")}
          error={errors.issueDate?.message}
        />
        <DatePicker
          label="Expiry date (optional)"
          {...register("expiryDate")}
          error={errors.expiryDate?.message}
        />
      </div>
      <TextArea
        label="Description (optional)"
        defaultValue={formState.defaultValues?.description}
        {...register("description")}
        error={errors.description?.message}
      />
    </div>
  );
}

export function EvidenceFile(props: {
  label: string;
  fileName?: string;
  error?: string;
  onFile: (file: File) => void;
}) {
  return (
    <FileDropzone
      accept=".pdf,.jpg,.jpeg,.png,.docx"
      hint="PDF, JPG, PNG or DOCX, up to 10 MB"
      {...props}
    />
  );
}
