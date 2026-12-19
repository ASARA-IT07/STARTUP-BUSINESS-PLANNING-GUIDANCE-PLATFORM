import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { FilesModule } from "../files/files.module.js";
import { ReviewController } from "./review.controller.js";
import { ReviewService } from "./review.service.js";

@Module({
  imports: [AuditModule, FilesModule],
  controllers: [ReviewController],
  providers: [ReviewService],
})
export class ReviewModule {}
