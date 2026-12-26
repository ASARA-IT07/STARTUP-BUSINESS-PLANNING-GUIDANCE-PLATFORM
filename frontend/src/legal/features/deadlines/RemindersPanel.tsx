"use client";

import { useState } from "react";
import { Badge } from "@/legal/components/ui/Badge";
import { Button } from "@/legal/components/ui/Button";
import { Card } from "@/legal/components/ui/Card";
import { ConfirmDialog } from "@/legal/components/ui/overlays";
import { QueryState } from "@/legal/components/ui/QueryState";
import { useToast } from "@/legal/components/ui/Toast";
import {
  useDeadlineChange,
  useReminders,
  type DeadlineChange,
} from "@/legal/features/deadlines/queries";
import { reminderDue } from "@/legal/features/deadlines/rules";
import type { Reminder } from "@/legal/types/deadline";

export function RemindersPanel({
  title,
  today,
}: {
  // The name of whatever the reminder points at.
  title: (reminder: Reminder) => string;
  today: string;
}) {
  const reminders = useReminders();
  const change = useDeadlineChange();
  const toast = useToast();
  const [removing, setRemoving] = useState<Reminder | null>(null);
  const run = (next: DeadlineChange, done: string) =>
    change.mutate(next, {
      onSuccess: () => toast(done),
      onError: (error) => toast(error.message),
    });

  return (
    <Card title="Reminders">
      <QueryState query={reminders}>
        {(rows) =>
          rows.length === 0 ? (
            <p className="text-sm text-muted">No reminders set.</p>
          ) : (
            <ul className="space-y-3 text-sm">
              {[...rows]
                .sort((a, b) => a.remindAt.localeCompare(b.remindAt))
                .map((reminder) => (
                  <li key={reminder.id} className="space-y-1">
                    <p className="font-semibold break-words">
                      {title(reminder)}
                    </p>
                    <p className="flex flex-wrap items-center gap-2">
                      {reminder.remindAt}
                      {reminderDue.now(reminder, today) && (
                        <Badge tone="warning">Due now</Badge>
                      )}
                      {reminder.status === "shown" && <Badge>Read</Badge>}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {reminderDue.now(reminder, today) && (
                        <Button
                          variant="secondary"
                          onClick={() =>
                            run(
                              { type: "dismissReminder", id: reminder.id },
                              "Marked as read",
                            )
                          }
                        >
                          Mark as read
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        aria-label={`Delete reminder: ${title(reminder)}`}
                        onClick={() => setRemoving(reminder)}
                      >
                        Delete
                      </Button>
                    </div>
                  </li>
                ))}
            </ul>
          )
        }
      </QueryState>
      {removing && (
        <ConfirmDialog
          open
          onClose={() => setRemoving(null)}
          title="Delete this reminder?"
          message="You will not be reminded."
          confirmLabel="Delete"
          onConfirm={() =>
            run({ type: "deleteReminder", id: removing.id }, "Reminder deleted")
          }
        />
      )}
    </Card>
  );
}
