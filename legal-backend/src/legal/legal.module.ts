import { Module } from "@nestjs/common";
import { ActionsModule } from "./actions/actions.module.js";
import { AssistantModule } from "./assistant/assistant.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { AuditModule } from "./audit/audit.module.js";
import { BusinessModule } from "./business/business.module.js";
import { ChecklistModule } from "./checklist/checklist.module.js";
import { DeadlinesModule } from "./deadlines/deadlines.module.js";
import { EvidenceModule } from "./evidence/evidence.module.js";
import { KnowledgeModule } from "./knowledge/knowledge.module.js";
import { RequirementsModule } from "./requirements/requirements.module.js";
import { ReviewModule } from "./review/review.module.js";
import { SourcesModule } from "./sources/sources.module.js";
import { TemplatesModule } from "./templates/templates.module.js";

// The one module the team's application would import. Legal's own modules
// (sources, requirements, evidence, ...) are added here.
@Module({
  imports: [
    AuthModule,
    BusinessModule,
    SourcesModule,
    ReviewModule,
    RequirementsModule,
    ChecklistModule,
    EvidenceModule,
    ActionsModule,
    DeadlinesModule,
    AssistantModule,
    TemplatesModule,
    KnowledgeModule,
    AuditModule,
  ],
})
export class LegalModule {}
