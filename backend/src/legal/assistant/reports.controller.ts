import { Controller, Get, HttpCode, Param, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Roles } from "../auth/decorators.js";
import { IdPipe } from "../common/input.js";
import { FeedbackService } from "./feedback.service.js";

@ApiTags("curator")
@Roles("CURATOR")
@Controller("curator/reports")
export class ReportsController {
  constructor(private readonly feedback: FeedbackService) {}

  @Get()
  @ApiOperation({ summary: "Reported answers. Never identifies the business" })
  list() {
    return this.feedback.reports();
  }

  @Post(":reportId/resolve")
  @HttpCode(204)
  @ApiOperation({ summary: "Marks a report as dealt with" })
  resolve(@Param("reportId", IdPipe) reportId: string) {
    return this.feedback.resolve(reportId);
  }
}
