import { Body, Controller, Get, HttpCode, Param, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import type { z } from "zod";
import type { CurrentUser } from "../auth/current-user.js";
import { Roles, User } from "../auth/decorators.js";
import { IdPipe, ZodBody, ZodPipe } from "../common/input.js";
import { EvidenceReviewService } from "./evidence-review.service.js";
import { returnSchema } from "./evidence.schemas.js";

@ApiTags("evidence review")
@Roles("COMPLIANCE_REVIEWER")
@Controller("review/evidence")
export class EvidenceReviewController {
  constructor(private readonly review: EvidenceReviewService) {}

  @Get()
  @ApiOperation({ summary: "Submitted evidence; empty while review is off" })
  queue(@User() user: CurrentUser) {
    return this.review.queue(user);
  }

  @Get(":evidenceId")
  @ApiOperation({ summary: "Open it. Every opening is logged." })
  open(
    @User() user: CurrentUser,
    @Param("evidenceId", IdPipe) evidenceId: string,
  ) {
    return this.review.open(user, evidenceId);
  }

  @Get(":evidenceId/versions/:versionId/file")
  @ApiOperation({ summary: "A download link that lasts 5 minutes" })
  file(
    @User() user: CurrentUser,
    @Param("evidenceId", IdPipe) evidenceId: string,
    @Param("versionId", IdPipe) versionId: string,
  ) {
    return this.review.fileLink(user, evidenceId, versionId);
  }

  @Post(":evidenceId/accept")
  @HttpCode(204)
  accept(
    @User() user: CurrentUser,
    @Param("evidenceId", IdPipe) evidenceId: string,
  ) {
    return this.review.accept(user, evidenceId);
  }

  @Post(":evidenceId/return")
  @HttpCode(204)
  @ZodBody(returnSchema)
  sendBack(
    @User() user: CurrentUser,
    @Param("evidenceId", IdPipe) evidenceId: string,
    @Body(new ZodPipe(returnSchema)) body: z.infer<typeof returnSchema>,
  ) {
    return this.review.sendBack(user, evidenceId, body.comment);
  }
}
