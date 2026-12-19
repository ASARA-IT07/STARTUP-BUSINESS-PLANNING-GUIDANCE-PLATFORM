import { Module } from "@nestjs/common";
import { ChecklistModule } from "../checklist/checklist.module.js";
import { AssistantController } from "./assistant.controller.js";
import { AssistantService } from "./assistant.service.js";
import { FeedbackService } from "./feedback.service.js";
import { Indexer } from "./indexing.js";
import { DemoProvider, LlmProvider } from "./llm-provider.js";
import { RateLimit } from "./rate-limit.js";
import { ReportsController } from "./reports.controller.js";

@Module({
  imports: [ChecklistModule],
  controllers: [AssistantController, ReportsController],
  providers: [
    AssistantService,
    FeedbackService,
    Indexer,
    RateLimit,
    { provide: LlmProvider, useClass: DemoProvider },
  ],
})
export class AssistantModule {}
