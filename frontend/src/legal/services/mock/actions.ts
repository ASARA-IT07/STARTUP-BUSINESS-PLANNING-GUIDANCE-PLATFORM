import { actionSchema } from "@/legal/features/action-plan/plan";
import type { ActionService } from "@/legal/services/action.service";
import { NotFoundError } from "@/legal/services/errors";
import { saveRows } from "@/legal/services/mock/demo-store";
import { respond } from "@/legal/services/mock/scenario";
import type { ActionDetails, LegalAction } from "@/legal/types/action";
import type { ChecklistEntry } from "@/legal/types/requirement";

export const ACTIONS_KEY = "legal.demo.actions";

interface Context {
  rows: () => LegalAction[];
  entry: (businessId: string, requirementId: string) => ChecklistEntry;
  today: () => string;
}

// Nothing here changes a requirement: finishing an action is not completion.
export function createMockActions({
  rows,
  entry,
  today,
}: Context): ActionService {
  const find = (businessId: string, id: string) => {
    const found = rows().find(
      (a) => a.id === id && a.businessId === businessId,
    );
    if (!found) throw new NotFoundError();
    return found;
  };
  const clean = (businessId: string, details: ActionDetails): ActionDetails => {
    const parsed = actionSchema.safeParse({
      ...details,
      startDate: details.startDate ?? "",
      dueDate: details.dueDate ?? "",
      requirementId: details.requirementId ?? "",
    });
    if (!parsed.success) throw new Error(parsed.error.issues[0].message);
    const value = parsed.data;
    // Refuses a requirement that is not on this business's checklist.
    if (value.requirementId) entry(businessId, value.requirementId);
    return {
      ...value,
      startDate: value.startDate || null,
      dueDate: value.dueDate || null,
      requirementId: value.requirementId || null,
    };
  };
  const changed = (action: LegalAction) => {
    action.updatedAt = today();
    saveRows(ACTIONS_KEY, rows());
    return action;
  };

  return {
    listActions: (businessId) =>
      respond(() => rows().filter((a) => a.businessId === businessId), []),
    createAction: (businessId, details, source) =>
      respond(() => {
        const action: LegalAction = {
          ...clean(businessId, details),
          id: `act-${crypto.randomUUID()}`,
          businessId,
          createdAt: today(),
          updatedAt: today(),
          createdBy: "demo-user",
          isDemo: true,
          origin: source?.origin ?? "manual",
          evidenceId: source?.evidenceId ?? null,
          status: "To do",
          completedAt: null,
        };
        rows().push(action);
        return changed(action);
      }),
    updateAction: (businessId, id, details) =>
      respond(() => {
        const action = find(businessId, id);
        Object.assign(action, clean(businessId, details));
        return changed(action);
      }),
    setActionStatus: (businessId, id, status) =>
      respond(() => {
        const action = find(businessId, id);
        action.status = status;
        action.completedAt = status === "Completed" ? today() : null;
        return changed(action);
      }),
    deleteAction: (businessId, id) =>
      respond(() => {
        rows().splice(rows().indexOf(find(businessId, id)), 1);
        saveRows(ACTIONS_KEY, rows());
      }),
  };
}
