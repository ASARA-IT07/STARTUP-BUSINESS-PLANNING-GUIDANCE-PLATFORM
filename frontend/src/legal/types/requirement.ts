import type { BusinessOwned, Citation, Entity } from "@/legal/types/common";
import type {
  ChecklistStatus,
  SourceVersionStatus,
} from "@/legal/types/status";

// Proposed rule format (gap G1): every condition must match the business's facts.
export interface ApplicabilityRule {
  allOf: { fact: string; equals: string }[];
}

export interface EvidenceRule {
  id: string;
  description: string;
  required: boolean;
}

// A statutory date exists only when a published requirement has one of these.
export interface DateRule {
  daysAfter: number;
  anchorFact: string;
  citation: Citation;
}

export interface LegalRequirement extends Entity {
  code: string;
  title: string;
  category: string;
  explanation: string;
  applicabilityRule: ApplicabilityRule;
  evidenceRules: EvidenceRule[];
  dateRule: DateRule | null;
  citations: Citation[];
  status: SourceVersionStatus;
  // Position in an ordered pathway such as registration.
  stepOrder: number | null;
}

export type Applicability = "applies" | "unknown" | "not_applicable";

export interface ChecklistItem extends BusinessOwned {
  requirementId: string;
  status: ChecklistStatus;
  applicability: Applicability;
  reasonText: string;
  completedAt: string | null;
  // A newer version changed the wording this item relies on.
  guidanceUpdated?: boolean;
  history: { id: string; at: string; text: string }[];
}

export interface ChecklistEntry {
  item: ChecklistItem;
  requirement: LegalRequirement;
}
