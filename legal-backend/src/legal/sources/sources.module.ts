import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { CuratorSourcesController } from "./curator-sources.controller.js";
import { CuratorSourcesService } from "./curator-sources.service.js";

@Module({
  imports: [AuditModule],
  controllers: [CuratorSourcesController],
  providers: [CuratorSourcesService],
})
export class SourcesModule {}
