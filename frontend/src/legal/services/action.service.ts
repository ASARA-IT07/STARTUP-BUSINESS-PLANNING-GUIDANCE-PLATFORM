import type { ActionDetails, LegalAction } from "@/legal/types/action";
import type { ActionStatus } from "@/legal/types/status";

export interface ActionService {
  listActions(businessId: string): Promise<LegalAction[]>;
  // Without a source, the action counts as added by hand.
  createAction(
    businessId: string,
    details: ActionDetails,
    source?: Pick<LegalAction, "origin" | "evidenceId">,
  ): Promise<LegalAction>;
  updateAction(
    businessId: string,
    actionId: string,
    details: ActionDetails,
  ): Promise<LegalAction>;
  setActionStatus(
    businessId: string,
    actionId: string,
    status: ActionStatus,
  ): Promise<LegalAction>;
  deleteAction(businessId: string, actionId: string): Promise<void>;
}
