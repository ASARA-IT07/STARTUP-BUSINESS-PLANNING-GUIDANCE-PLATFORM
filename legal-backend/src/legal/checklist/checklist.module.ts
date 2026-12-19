import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { BusinessModule } from "../business/business.module.js";
import { ChecklistController } from "./checklist.controller.js";
import { ChecklistService } from "./checklist.service.js";

@Module({
  imports: [AuditModule, BusinessModule],
  controllers: [ChecklistController],
  providers: [ChecklistService],
  exports: [ChecklistService],
})
export class ChecklistModule {}
