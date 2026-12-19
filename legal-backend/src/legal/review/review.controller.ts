import { Body, Controller, Get, HttpCode, Param, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import type { z } from "zod";
import type { CurrentUser } from "../auth/current-user.js";
import { Roles, User } from "../auth/decorators.js";
import { IdPipe, ZodBody, ZodPipe } from "../common/input.js";
import {
  archiveSchema,
  publishSchema,
  returnSchema,
  type PublishChoice,
} from "./review.schemas.js";
import { ReviewService } from "./review.service.js";

@ApiTags("review")
@Roles("REVIEWER")
@Controller("review")
export class ReviewController {
  constructor(private readonly review: ReviewService) {}

  @Get("queue")
  @ApiOperation({ summary: "Versions waiting and published" })
  queue(@User() user: CurrentUser) {
    return this.review.queue(user);
  }

  @Get("versions/:versionId")
  @ApiOperation({ summary: "A version beside the live one" })
  detail(
    @User() user: CurrentUser,
    @Param("versionId", IdPipe) versionId: string,
  ) {
    return this.review.detail(user, versionId);
  }

  @Get("versions/:versionId/file")
  @ApiOperation({ summary: "A link to the official PDF, for 5 minutes" })
  file(@Param("versionId", IdPipe) versionId: string) {
    return this.review.fileLink(versionId);
  }

  @Post("versions/:versionId/start")
  @HttpCode(204)
  @ApiOperation({ summary: "Submitted becomes In review" })
  start(
    @User() user: CurrentUser,
    @Param("versionId", IdPipe) versionId: string,
  ) {
    return this.review.start(user, versionId);
  }

  @Post("versions/:versionId/approve")
  @HttpCode(204)
  @ApiOperation({ summary: "Approve a version in review" })
  approve(
    @User() user: CurrentUser,
    @Param("versionId", IdPipe) versionId: string,
  ) {
    return this.review.approve(user, versionId);
  }

  @Post("versions/:versionId/return")
  @HttpCode(204)
  @ZodBody(returnSchema)
  @ApiOperation({ summary: "Send back to the Curator with a comment" })
  sendBack(
    @User() user: CurrentUser,
    @Param("versionId", IdPipe) versionId: string,
    @Body(new ZodPipe(returnSchema)) body: z.infer<typeof returnSchema>,
  ) {
    return this.review.sendBack(user, versionId, body.comment);
  }

  @Post("versions/:versionId/publish")
  @HttpCode(204)
  @ZodBody(publishSchema)
  @ApiOperation({ summary: "Publish an approved version" })
  publish(
    @User() user: CurrentUser,
    @Param("versionId", IdPipe) versionId: string,
    @Body(new ZodPipe(publishSchema)) choice: PublishChoice,
  ) {
    return this.review.publish(user, versionId, choice);
  }

  @Post("versions/:versionId/archive")
  @HttpCode(204)
  @ZodBody(archiveSchema)
  @ApiOperation({ summary: "Withdraw a published version" })
  archive(
    @User() user: CurrentUser,
    @Param("versionId", IdPipe) versionId: string,
    @Body(new ZodPipe(archiveSchema)) body: z.infer<typeof archiveSchema>,
  ) {
    return this.review.archive(user, versionId, body.reason);
  }
}
