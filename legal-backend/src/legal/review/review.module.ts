import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { ReviewController } from "./review.controller.js";
import { ReviewService } from "./review.service.js";

@Module({
  imports: [AuditModule],
  controllers: [ReviewController],
  providers: [ReviewService],
})
export class ReviewModule {}
