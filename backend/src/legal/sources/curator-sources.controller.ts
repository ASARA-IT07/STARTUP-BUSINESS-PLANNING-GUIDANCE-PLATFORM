import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { CurrentUser } from "../auth/current-user.js";
import { Roles, User } from "../auth/decorators.js";
import { IdPipe, ZodBody, ZodPipe } from "../common/input.js";
import type { UploadedFileData } from "../files/file-check.js";
import { binaryField, readDetails, uploadFile } from "../files/upload.js";
import { CuratorSourcesService } from "./curator-sources.service.js";
import {
  provisionsSchema,
  sourceSchema,
  type ProvisionInput,
  type SourceDetails,
} from "./source.schemas.js";

@ApiTags("curator")
@Roles("CURATOR")
@Controller("curator")
export class CuratorSourcesController {
  constructor(private readonly sources: CuratorSourcesService) {}

  @Get("sources")
  @ApiOperation({ summary: "All sources with their versions" })
  list() {
    return this.sources.list();
  }

  @Get("sources/:sourceId")
  @ApiOperation({ summary: "One source with versions and sections" })
  get(@Param("sourceId", IdPipe) sourceId: string) {
    return this.sources.get(sourceId);
  }

  @Post("sources")
  @UseInterceptors(uploadFile)
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: { details: { type: "string" }, file: binaryField },
    },
  })
  @ApiOperation({ summary: "New source with its official PDF" })
  create(
    @User() user: CurrentUser,
    @Body("details") details: string,
    @UploadedFile() file?: UploadedFileData,
  ) {
    return this.sources.create(user, readDetails(sourceSchema, details), file);
  }

  @Put("versions/:versionId/file")
  @HttpCode(204)
  @UseInterceptors(uploadFile)
  @ApiConsumes("multipart/form-data")
  @ApiBody({ schema: { type: "object", properties: { file: binaryField } } })
  @ApiOperation({ summary: "Upload or replace a draft's official PDF" })
  saveFile(
    @User() user: CurrentUser,
    @Param("versionId", IdPipe) versionId: string,
    @UploadedFile() file?: UploadedFileData,
  ) {
    return this.sources.saveFile(user, versionId, file);
  }

  @Put("sources/:sourceId")
  @ZodBody(sourceSchema)
  @ApiOperation({ summary: "Edit details of a never-published source" })
  update(
    @Param("sourceId", IdPipe) sourceId: string,
    @Body(new ZodPipe(sourceSchema)) details: SourceDetails,
  ) {
    return this.sources.update(sourceId, details);
  }

  @Post("sources/:sourceId/versions")
  @ApiOperation({ summary: "Start an amendment of a published source" })
  newVersion(
    @User() user: CurrentUser,
    @Param("sourceId", IdPipe) sourceId: string,
  ) {
    return this.sources.newVersion(user, sourceId);
  }

  @Put("versions/:versionId/provisions")
  @HttpCode(204)
  @ZodBody(provisionsSchema)
  @ApiOperation({ summary: "Replace the parts and sections of a draft" })
  saveProvisions(
    @User() user: CurrentUser,
    @Param("versionId", IdPipe) versionId: string,
    @Body(new ZodPipe(provisionsSchema)) provisions: ProvisionInput[],
  ) {
    return this.sources.saveProvisions(user, versionId, provisions);
  }

  @Post("versions/:versionId/submit")
  @HttpCode(204)
  @ApiOperation({ summary: "Submit for review; locks the version" })
  submit(
    @User() user: CurrentUser,
    @Param("versionId", IdPipe) versionId: string,
  ) {
    return this.sources.submit(user, versionId);
  }

  @Post("versions/:versionId/withdraw")
  @HttpCode(204)
  @ApiOperation({ summary: "Take back before the review starts" })
  withdraw(
    @User() user: CurrentUser,
    @Param("versionId", IdPipe) versionId: string,
  ) {
    return this.sources.withdraw(user, versionId);
  }
}
