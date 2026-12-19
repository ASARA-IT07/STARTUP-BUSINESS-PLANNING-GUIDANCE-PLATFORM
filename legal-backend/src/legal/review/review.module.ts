import { Module } from "@nestjs/common";
import { IndexingModule } from "../assistant/indexing.module.js";
import { AuditModule } from "../audit/audit.module.js";
import { FilesModule } from "../files/files.module.js";
import { ReviewController } from "./review.controller.js";
import { ReviewService } from "./review.service.js";

@Module({
  imports: [AuditModule, FilesModule, IndexingModule],
  controllers: [ReviewController],
  providers: [ReviewService],
})
export class ReviewModule {}
