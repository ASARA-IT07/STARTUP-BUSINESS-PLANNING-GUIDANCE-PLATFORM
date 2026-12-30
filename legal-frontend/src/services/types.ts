import type { ActionService } from "@/services/action.service";
import type { AssistantService } from "@/services/assistant.service";
import type { BusinessService } from "@/services/business.service";
import type { CuratorService } from "@/services/curator.service";
import type { DeadlineService } from "@/services/deadline.service";
import type { EvidenceService } from "@/services/evidence.service";
import type { KnowledgeService } from "@/services/knowledge.service";
import type { RequirementService } from "@/services/requirement.service";
import type { ReviewService } from "@/services/review.service";

export interface Services {
  review: ReviewService;
  curator: CuratorService;
  business: BusinessService;
  requirements: RequirementService;
  evidence: EvidenceService;
  actions: ActionService;
  deadlines: DeadlineService;
  knowledge: KnowledgeService;
  assistant: AssistantService;
}
