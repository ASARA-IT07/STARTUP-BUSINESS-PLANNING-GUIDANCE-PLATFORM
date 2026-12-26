import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { FilesModule } from "../files/files.module.js";
import { TemplatesService } from "./templates.service.js";
import {
  CuratorTemplatesController,
  KnowledgeTemplatesController,
  ReviewTemplatesController,
} from "./templates.controller.js";

@Module({
  imports: [AuditModule, FilesModule],
  controllers: [
    CuratorTemplatesController,
    ReviewTemplatesController,
    KnowledgeTemplatesController,
  ],
  providers: [TemplatesService],
})
export class TemplatesModule {}
