import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { BusinessModule } from "../business/business.module.js";
import { ChecklistModule } from "../checklist/checklist.module.js";
import { FilesModule } from "../files/files.module.js";
import { EvidenceReviewController } from "./evidence-review.controller.js";
import { EvidenceReviewService } from "./evidence-review.service.js";
import { EvidenceController } from "./evidence.controller.js";
import { EvidenceService } from "./evidence.service.js";

@Module({
  imports: [AuditModule, BusinessModule, ChecklistModule, FilesModule],
  controllers: [EvidenceController, EvidenceReviewController],
  providers: [EvidenceService, EvidenceReviewService],
})
export class EvidenceModule {}
