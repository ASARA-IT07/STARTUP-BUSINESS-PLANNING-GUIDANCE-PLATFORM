"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/legal/components/ui/Button";
import { DatePicker, Select, TextField } from "@/legal/components/ui/fields";
import { deadlineSchema } from "@/legal/features/deadlines/rules";
import type { Deadline, InternalDeadlineDetails } from "@/legal/types/deadline";

type Option = { value: string; label: string };

export function DeadlineForm({
  deadline,
  requirements,
  actions,
  pending,
  onSave,
}: {
  deadline?: Deadline;
  requirements: Option[];
  actions: Option[];
  pending: boolean;
  onSave: (details: InternalDeadlineDetails) => void;
}) {
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(deadlineSchema),
    defaultValues: {
      title: deadline?.title ?? "",
      dueDate: deadline?.dueDate ?? "",
      requirementId: deadline?.requirementId ?? "",
      actionId: deadline?.actionId ?? "",
    },
  });
  const none = { value: "", label: "None" };

  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={handleSubmit((values) =>
        onSave({
          ...values,
          requirementId: values.requirementId || null,
          actionId: values.actionId || null,
        }),
      )}
    >
      <TextField
        label="Title"
        {...register("title")}
        error={formState.errors.title?.message}
      />
      <DatePicker
        label="Due date"
        {...register("dueDate")}
        error={formState.errors.dueDate?.message}
      />
      <Select
        label="Requirement (optional)"
        options={[none, ...requirements]}
        {...register("requirementId")}
      />
      <Select
        label="Action (optional)"
        options={[none, ...actions]}
        {...register("actionId")}
      />
      <Button type="submit" disabled={pending}>
        Save deadline
      </Button>
    </form>
  );
}
