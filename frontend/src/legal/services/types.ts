import type { AccountService } from "@/legal/services/account.service";
import type { ActionService } from "@/legal/services/action.service";
import type { AssistantService } from "@/legal/services/assistant.service";
import type { BusinessService } from "@/legal/services/business.service";
import type { CuratorService } from "@/legal/services/curator.service";
import type { DeadlineService } from "@/legal/services/deadline.service";
import type { EvidenceService } from "@/legal/services/evidence.service";
import type { KnowledgeService } from "@/legal/services/knowledge.service";
import type { RequirementService } from "@/legal/services/requirement.service";
import type { ReviewService } from "@/legal/services/review.service";

export interface Services {
  account: AccountService;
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
