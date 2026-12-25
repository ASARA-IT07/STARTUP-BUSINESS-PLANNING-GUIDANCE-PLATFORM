import { Module } from "@nestjs/common";
import { CuratorRequirementsController } from "./curator-requirements.controller.js";
import { CuratorRequirementsService } from "./curator-requirements.service.js";

@Module({
  controllers: [CuratorRequirementsController],
  providers: [CuratorRequirementsService],
})
export class RequirementsModule {}
