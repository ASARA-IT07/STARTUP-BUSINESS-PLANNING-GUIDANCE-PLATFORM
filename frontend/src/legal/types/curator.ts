import type { LegalRequirement } from "@/legal/types/requirement";
import type {
  LegalSource,
  Provision,
  SourceVersion,
} from "@/legal/types/source";
import type { AnswerFeedback, Message } from "@/legal/types/assistant";

// A requirement being written. Owners never see these.
export interface RequirementDraft extends LegalRequirement {
  versionId: string;
  // The published requirement it will replace, if any.
  basedOn: string | null;
}

export interface CuratorSource {
  source: LegalSource;
  // Newest first, in any state.
  versions: SourceVersion[];
}

export interface CuratorSourceDetail extends CuratorSource {
  provisions: Provision[];
  requirements: RequirementDraft[];
}

export interface RequirementInput {
  title: string;
  category: string;
  explanation: string;
  applicabilityRule: LegalRequirement["applicabilityRule"];
  // An existing rule keeps its id, so evidence stays linked to it.
  evidenceRules: { id?: string; description: string; required: boolean }[];
  dateRule: {
    daysAfter: number;
    anchorFact: string;
    provisionId: string;
  } | null;
  provisionIds: string[];
}

// An owner's report, without anything that identifies the business.
export interface IssueReport {
  id: string;
  createdAt: string;
  question: string;
  answer: string;
  citations: Message["citations"];
  issueType: string;
  comment: string;
  status: AnswerFeedback["status"];
}
