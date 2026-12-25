"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/legal/components/ui/Button";
import {
  DatePicker,
  Select,
  TextArea,
  TextField,
} from "@/legal/components/ui/fields";
import { actionSchema, PRIORITIES } from "@/legal/features/action-plan/plan";
import type { ActionDetails, LegalAction } from "@/legal/types/action";
import type { ChecklistEntry } from "@/legal/types/requirement";

export function ActionForm({
  action,
  requirementId,
  entries,
  pending,
  onSave,
}: {
  action?: LegalAction;
  requirementId?: string;
  entries: ChecklistEntry[];
  pending: boolean;
  onSave: (details: ActionDetails) => void;
}) {
  const form = useForm({
    resolver: zodResolver(actionSchema),
    defaultValues: {
      title: action?.title ?? "",
      description: action?.description ?? "",
      priority: action?.priority ?? "Medium",
      startDate: action?.startDate ?? "",
      dueDate: action?.dueDate ?? "",
      requirementId: action?.requirementId ?? requirementId ?? "",
      notes: action?.notes ?? "",
    },
  });
  const { register, formState } = form;
  const errors = formState.errors;

  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={form.handleSubmit((values) =>
        onSave({
          ...values,
          startDate: values.startDate || null,
          dueDate: values.dueDate || null,
          requirementId: values.requirementId || null,
        }),
      )}
    >
      <TextField
        label="Title"
        {...register("title")}
        error={errors.title?.message}
      />
      <Select
        label="Priority"
        options={PRIORITIES.map((p) => ({ value: p, label: p }))}
        {...register("priority")}
        error={errors.priority?.message}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <DatePicker
          label="Start date (optional)"
          {...register("startDate")}
          error={errors.startDate?.message}
        />
        <DatePicker
          label="Due date (optional)"
          {...register("dueDate")}
          error={errors.dueDate?.message}
        />
      </div>
      <Select
        label="Requirement (optional)"
        options={[
          { value: "", label: "None" },
          ...entries.map((e) => ({
            value: e.requirement.id,
            label: e.requirement.title,
          })),
        ]}
        {...register("requirementId")}
      />
      <TextArea
        label="Description (optional)"
        defaultValue={formState.defaultValues?.description}
        {...register("description")}
        error={errors.description?.message}
      />
      <TextArea
        label="Notes (optional)"
        defaultValue={formState.defaultValues?.notes}
        {...register("notes")}
        error={errors.notes?.message}
      />
      <Button type="submit" disabled={pending}>
        Save action
      </Button>
    </form>
  );
}
