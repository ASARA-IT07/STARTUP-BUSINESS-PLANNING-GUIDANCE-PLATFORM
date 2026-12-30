import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { ChecklistModule } from "../checklist/checklist.module.js";
import { ActionsController } from "./actions.controller.js";
import { ActionsService } from "./actions.service.js";

@Module({
  imports: [AuditModule, ChecklistModule],
  controllers: [ActionsController],
  providers: [ActionsService],
})
export class ActionsModule {}
