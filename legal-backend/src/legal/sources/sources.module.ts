import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { FilesModule } from "../files/files.module.js";
import { CuratorSourcesController } from "./curator-sources.controller.js";
import { CuratorSourcesService } from "./curator-sources.service.js";

@Module({
  imports: [AuditModule, FilesModule],
  controllers: [CuratorSourcesController],
  providers: [CuratorSourcesService],
})
export class SourcesModule {}
