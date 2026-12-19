import { deadlineSchema, reminderDue } from "@/features/deadlines/rules";
import type { DeadlineService } from "@/services/deadline.service";
import { NotFoundError } from "@/services/errors";
import { saveRows } from "@/services/mock/demo-store";
import { respond } from "@/services/mock/scenario";
import type { LegalAction } from "@/types/action";
import type {
  Deadline,
  InternalDeadlineDetails,
  Reminder,
  ReminderTarget,
} from "@/types/deadline";
import type { Evidence } from "@/types/evidence";
import type { ChecklistItem } from "@/types/requirement";

export const DEADLINES_KEY = "legal.demo.deadlines";
export const REMINDERS_KEY = "legal.demo.reminders";

interface Context {
  deadlines: () => Deadline[];
  reminders: () => Reminder[];
  items: () => ChecklistItem[];
  evidence: () => Evidence[];
  actions: () => LegalAction[];
  today: () => string;
  reviewOn: () => boolean;
}

// Statutory dates come from date rules only, so no function here can set one.
export function createMockDeadlines({
  deadlines,
  reminders,
  items,
  evidence,
  actions,
  today,
  reviewOn,
}: Context): DeadlineService {
  const item = (businessId: string, requirementId: string) =>
    items().find(
      (i) => i.businessId === businessId && i.requirementId === requirementId,
    );

  // Stored deadlines, plus renewals worked out from evidence expiry dates.
  const all = (businessId: string): Deadline[] => {
    const stored = deadlines()
      .filter((d) => d.businessId === businessId)
      .map((d) =>
        d.type === "statutory" && d.requirementId
          ? {
              ...d,
              done: item(businessId, d.requirementId)?.status === "Completed",
            }
          : d,
      );
    const renewals = evidence()
      .filter(
        (e) =>
          e.businessId === businessId &&
          e.expiryDate &&
          (!reviewOn() || e.status === "Accepted"),
      )
      .map((e): Deadline => ({
        id: `ddl-exp-${e.id}`,
        businessId,
        createdAt: e.createdAt,
        updatedAt: e.updatedAt,
        createdBy: e.createdBy,
        isDemo: e.isDemo,
        type: "internal",
        title: `Renew: ${e.title}`,
        dueDate: e.expiryDate!,
        requirementId:
          items().find((i) => i.id === e.checklistItemId)?.requirementId ??
          null,
        actionId: null,
        evidenceId: e.id,
        citation: null,
        done: false,
      }));
    return [...stored, ...renewals];
  };

  // Only deadlines the owner added can be changed.
  const editable = (businessId: string, id: string) => {
    const found = all(businessId).find((d) => d.id === id);
    if (!found) throw new NotFoundError();
    if (found.type === "statutory")
      throw new Error("Statutory deadlines cannot be changed.");
    if (found.evidenceId)
      throw new Error("Change the evidence's expiry date instead.");
    return deadlines().find((d) => d.id === id)!;
  };
  const targetExists = (
    businessId: string,
    type: ReminderTarget,
    id: string,
  ) => {
    if (type === "deadline") return all(businessId).some((d) => d.id === id);
    if (type === "requirement") return Boolean(item(businessId, id));
    return actions().some((a) => a.id === id && a.businessId === businessId);
  };
  const clean = (
    businessId: string,
    details: InternalDeadlineDetails,
  ): InternalDeadlineDetails => {
    const parsed = deadlineSchema.safeParse({
      ...details,
      requirementId: details.requirementId ?? "",
      actionId: details.actionId ?? "",
    });
    if (!parsed.success) throw new Error(parsed.error.issues[0].message);
    const value = parsed.data;
    for (const [type, id] of [
      ["requirement", value.requirementId],
      ["action", value.actionId],
    ] as const) {
      if (id && !targetExists(businessId, type, id)) throw new NotFoundError();
    }
    return {
      ...value,
      requirementId: value.requirementId || null,
      actionId: value.actionId || null,
    };
  };
  const changed = (deadline: Deadline) => {
    deadline.updatedAt = today();
    saveRows(
      DEADLINES_KEY,
      deadlines().filter((d) => d.type === "internal"),
    );
    return deadline;
  };
  const reminder = (businessId: string, id: string) => {
    const found = reminders().find(
      (r) => r.id === id && r.businessId === businessId,
    );
    if (!found) throw new NotFoundError();
    return found;
  };
  const stamp = (businessId: string) => ({
    businessId,
    createdAt: today(),
    updatedAt: today(),
    createdBy: "demo-user",
    isDemo: true,
  });

  return {
    listDeadlines: (businessId) => respond(() => all(businessId), []),
    createDeadline: (businessId, details) =>
      respond(() => {
        const made: Deadline = {
          ...clean(businessId, details),
          ...stamp(businessId),
          id: `ddl-${crypto.randomUUID()}`,
          type: "internal",
          evidenceId: null,
          citation: null,
          done: false,
        };
        deadlines().push(made);
        return changed(made);
      }),
    updateDeadline: (businessId, id, details) =>
      respond(() => {
        const found = editable(businessId, id);
        Object.assign(found, clean(businessId, details));
        return changed(found);
      }),
    setDeadlineDone: (businessId, id, done) =>
      respond(() => {
        const found = editable(businessId, id);
        found.done = done;
        return changed(found);
      }),
    deleteDeadline: (businessId, id) =>
      respond(() => {
        const found = editable(businessId, id);
        deadlines().splice(deadlines().indexOf(found), 1);
        changed(found);
      }),
    // Reminders whose target has gone are left out.
    listReminders: (businessId) =>
      respond(
        () =>
          reminders().filter(
            (r) =>
              r.businessId === businessId &&
              targetExists(businessId, r.targetType, r.targetId),
          ),
        [],
      ),
    createReminder: (businessId, { targetType, targetId, remindAt }) =>
      respond(() => {
        if (!targetExists(businessId, targetType, targetId))
          throw new NotFoundError();
        if (!reminderDue.valid(remindAt, today()))
          throw new Error("Choose today or a later date.");
        const made: Reminder = {
          ...stamp(businessId),
          id: `rem-${crypto.randomUUID()}`,
          userId: "demo-user",
          targetType,
          targetId,
          remindAt,
          status: "pending",
        };
        reminders().push(made);
        saveRows(REMINDERS_KEY, reminders());
        return made;
      }),
    dismissReminder: (businessId, id) =>
      respond(() => {
        const found = reminder(businessId, id);
        found.status = "shown";
        saveRows(REMINDERS_KEY, reminders());
        return found;
      }),
    deleteReminder: (businessId, id) =>
      respond(() => {
        reminders().splice(reminders().indexOf(reminder(businessId, id)), 1);
        saveRows(REMINDERS_KEY, reminders());
      }),
  };
}
