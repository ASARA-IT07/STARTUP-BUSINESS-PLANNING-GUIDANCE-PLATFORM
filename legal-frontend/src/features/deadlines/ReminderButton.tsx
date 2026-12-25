"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { DatePicker } from "@/components/ui/fields";
import { Modal } from "@/components/ui/overlays";
import { useToast } from "@/components/ui/Toast";
import { useDeadlineChange } from "@/features/deadlines/queries";
import { reminderDue } from "@/features/deadlines/rules";
import { todayIso } from "@/lib/dates";
import type { ReminderTarget } from "@/types/deadline";

export function ReminderButton({
  targetType,
  targetId,
  title,
}: {
  targetType: ReminderTarget;
  targetId: string;
  title: string;
}) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [problem, setProblem] = useState<string>();
  const change = useDeadlineChange();
  const toast = useToast();
  const today = todayIso();

  return (
    <>
      <Button
        variant="secondary"
        aria-label={`Set reminder: ${title}`}
        onClick={() => {
          setDate("");
          setProblem(undefined);
          setOpen(true);
        }}
      >
        Set reminder
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Set reminder">
        {open && (
          <form
            noValidate
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (!reminderDue.valid(date, today)) {
                setProblem("Choose today or a later date.");
                return;
              }
              change.mutate(
                {
                  type: "remind",
                  reminder: { targetType, targetId, remindAt: date },
                },
                {
                  onSuccess: () => {
                    toast("Reminder set");
                    setOpen(false);
                  },
                  onError: (error) => toast(error.message),
                },
              );
            }}
          >
            <p className="text-sm">{title}</p>
            <DatePicker
              label="Remind me on"
              min={today}
              value={date}
              error={problem}
              hint="Shown in the app only. No email is sent."
              onChange={(event) => setDate(event.target.value)}
            />
            <Button type="submit" disabled={change.isPending}>
              Save reminder
            </Button>
          </form>
        )}
      </Modal>
    </>
  );
}
