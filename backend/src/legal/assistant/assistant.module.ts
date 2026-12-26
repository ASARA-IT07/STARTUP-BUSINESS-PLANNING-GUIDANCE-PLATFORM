import { Module } from "@nestjs/common";
import { ENV } from "../../config/config.module.js";
import { BusinessModule } from "../business/business.module.js";
import { ChecklistModule } from "../checklist/checklist.module.js";
import { createProvider } from "./ai-models.js";
import { AssistantController } from "./assistant.controller.js";
import { AssistantService } from "./assistant.service.js";
import { FeedbackService } from "./feedback.service.js";
import { IndexingModule } from "./indexing.module.js";
import { LlmProvider } from "./llm-provider.js";
import { RateLimit } from "./rate-limit.js";
import { ReportsController } from "./reports.controller.js";

@Module({
  imports: [BusinessModule, ChecklistModule, IndexingModule],
  controllers: [AssistantController, ReportsController],
  providers: [
    AssistantService,
    FeedbackService,
    RateLimit,
    { provide: LlmProvider, useFactory: createProvider, inject: [ENV] },
  ],
})
export class AssistantModule {}
