import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { z } from "zod";
import type { CurrentUser } from "../auth/current-user.js";
import { Roles, User } from "../auth/decorators.js";
import { IdPipe, ZodBody, ZodPipe } from "../common/input.js";
import type { UploadedFileData } from "../files/file-check.js";
import { binaryField, readDetails, uploadFile } from "../files/upload.js";
import { archiveSchema, returnSchema } from "../review/review.schemas.js";
import { businessTypeSchema, templateSchema } from "./template.schemas.js";
import { TemplatesService } from "./templates.service.js";

const form = {
  schema: {
    type: "object" as const,
    properties: { details: { type: "string" }, file: binaryField },
  },
};

@ApiTags("curator")
@Roles("CURATOR")
@Controller("curator/templates")
export class CuratorTemplatesController {
  constructor(private readonly templates: TemplatesService) {}

  @Get()
  list() {
    return this.templates.list();
  }

  @Post()
  @UseInterceptors(uploadFile)
  @ApiConsumes("multipart/form-data")
  @ApiBody(form)
  create(
    @User() user: CurrentUser,
    @Body("details") details: string,
    @UploadedFile() file?: UploadedFileData,
  ) {
    const read = readDetails(templateSchema, details);
    return this.templates.create(user, read, file);
  }

  @Put(":templateId")
  @UseInterceptors(uploadFile)
  @ApiConsumes("multipart/form-data")
  @ApiBody(form)
  update(
    @User() user: CurrentUser,
    @Param("templateId", IdPipe) templateId: string,
    @Body("details") details: string,
    @UploadedFile() file?: UploadedFileData,
  ) {
    const read = readDetails(templateSchema, details);
    return this.templates.update(user, templateId, read, file);
  }

  @Post(":templateId/versions")
  newVersion(
    @User() user: CurrentUser,
    @Param("templateId", IdPipe) templateId: string,
  ) {
    return this.templates.newVersion(user, templateId);
  }

  @Post(":templateId/submit")
  @HttpCode(204)
  submit(
    @User() user: CurrentUser,
    @Param("templateId", IdPipe) templateId: string,
  ) {
    return this.templates.submit(user, templateId);
  }

  @Post(":templateId/withdraw")
  @HttpCode(204)
  withdraw(
    @User() user: CurrentUser,
    @Param("templateId", IdPipe) templateId: string,
  ) {
    return this.templates.withdraw(user, templateId);
  }
}

@ApiTags("review")
@Roles("REVIEWER")
@Controller("review/templates")
export class ReviewTemplatesController {
  constructor(private readonly templates: TemplatesService) {}

  @Get(":templateId/file")
  @ApiOperation({ summary: "A download link that lasts 5 minutes" })
  file(@Param("templateId", IdPipe) templateId: string) {
    return this.templates.reviewLink(templateId);
  }

  @Post(":templateId/approve")
  @HttpCode(204)
  approve(
    @User() user: CurrentUser,
    @Param("templateId", IdPipe) templateId: string,
  ) {
    return this.templates.approve(user, templateId);
  }

  @Post(":templateId/return")
  @HttpCode(204)
  @ZodBody(returnSchema)
  sendBack(
    @User() user: CurrentUser,
    @Param("templateId", IdPipe) templateId: string,
    @Body(new ZodPipe(returnSchema)) body: z.infer<typeof returnSchema>,
  ) {
    return this.templates.sendBack(user, templateId, body.comment);
  }

  @Post(":templateId/archive")
  @HttpCode(204)
  @ZodBody(archiveSchema)
  archive(
    @User() user: CurrentUser,
    @Param("templateId", IdPipe) templateId: string,
    @Body(new ZodPipe(archiveSchema)) body: z.infer<typeof archiveSchema>,
  ) {
    return this.templates.archive(user, templateId, body.reason);
  }
}

// Published templates only, for any signed-in user.
@ApiTags("knowledge")
@Controller("knowledge/templates")
export class KnowledgeTemplatesController {
  constructor(private readonly templates: TemplatesService) {}

  @Get()
  list(@Query("businessType", new ZodPipe(businessTypeSchema)) type: string) {
    return this.templates.published(type);
  }

  @Get(":templateId/file")
  @ApiOperation({ summary: "A download link that lasts 5 minutes" })
  file(
    @Param("templateId", IdPipe) templateId: string,
    @Query("businessType", new ZodPipe(businessTypeSchema)) type: string,
  ) {
    return this.templates.publishedLink(templateId, type);
  }
}
