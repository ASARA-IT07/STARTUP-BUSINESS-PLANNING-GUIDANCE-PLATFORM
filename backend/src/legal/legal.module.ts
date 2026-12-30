import { Module } from "@nestjs/common";
import { RouterModule } from "@nestjs/core";
import { ActionsModule } from "./actions/actions.module.js";
import { AssistantModule } from "./assistant/assistant.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { AuditModule } from "./audit/audit.module.js";
import { BusinessModule } from "./business/business.module.js";
import { ChecklistModule } from "./checklist/checklist.module.js";
import { DeadlinesModule } from "./deadlines/deadlines.module.js";
import { EvidenceModule } from "./evidence/evidence.module.js";
import { FilesModule } from "./files/files.module.js";
import { KnowledgeModule } from "./knowledge/knowledge.module.js";
import { RequirementsModule } from "./requirements/requirements.module.js";
import { ReviewModule } from "./review/review.module.js";
import { SourcesModule } from "./sources/sources.module.js";
import { TemplatesModule } from "./templates/templates.module.js";

// Legal's own modules (sources, requirements, evidence, ...) are added here. A
// module with a controller must be in this list to get the /api/legal address.
const MODULES = [
  AuthModule,
  BusinessModule,
  SourcesModule,
  ReviewModule,
  RequirementsModule,
  ChecklistModule,
  EvidenceModule,
  FilesModule,
  ActionsModule,
  DeadlinesModule,
  AssistantModule,
  TemplatesModule,
  KnowledgeModule,
  AuditModule,
];

// The one module the team's application imports.
@Module({
  imports: [
    ...MODULES,
    RouterModule.register([{ path: "legal", children: MODULES }]),
  ],
})
export class LegalModule {}
