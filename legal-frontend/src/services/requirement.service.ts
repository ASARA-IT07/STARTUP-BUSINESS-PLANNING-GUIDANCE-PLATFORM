import type { ChecklistEntry } from "@/types/requirement";

export interface RequirementService {
  listChecklist(businessId: string): Promise<ChecklistEntry[]>;
  getChecklistEntry(
    businessId: string,
    requirementId: string,
  ): Promise<ChecklistEntry>;
  // Only for requirements that need no evidence (D3).
  confirmRequirement(
    businessId: string,
    requirementId: string,
  ): Promise<ChecklistEntry>;
  reopenRequirement(
    businessId: string,
    requirementId: string,
  ): Promise<ChecklistEntry>;
}
