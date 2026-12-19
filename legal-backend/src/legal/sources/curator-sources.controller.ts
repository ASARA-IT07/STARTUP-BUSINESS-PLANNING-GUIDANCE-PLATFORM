import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import type { CurrentUser } from "../auth/current-user.js";
import { Roles, User } from "../auth/decorators.js";
import { IdPipe, ZodBody, ZodPipe } from "../common/input.js";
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
  @ZodBody(sourceSchema)
  @ApiOperation({ summary: "New source, with version 1 as Draft" })
  create(
    @User() user: CurrentUser,
    @Body(new ZodPipe(sourceSchema)) details: SourceDetails,
  ) {
    return this.sources.create(user, details);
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
