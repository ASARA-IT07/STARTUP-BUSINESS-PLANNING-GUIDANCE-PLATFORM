import {
  Body,
  Controller,
  Delete,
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
import { CuratorRequirementsService } from "./curator-requirements.service.js";
import {
  requirementSchema,
  type RequirementInput,
} from "./requirement.schemas.js";

@ApiTags("curator")
@Roles("CURATOR")
@Controller("curator")
export class CuratorRequirementsController {
  constructor(private readonly requirements: CuratorRequirementsService) {}

  @Post("versions/:versionId/requirements")
  @ZodBody(requirementSchema)
  @ApiOperation({ summary: "Add a requirement to a draft version" })
  add(
    @User() user: CurrentUser,
    @Param("versionId", IdPipe) versionId: string,
    @Body(new ZodPipe(requirementSchema)) input: RequirementInput,
  ) {
    return this.requirements.save(user, versionId, null, input);
  }

  @Put("versions/:versionId/requirements/:requirementId")
  @ZodBody(requirementSchema)
  @ApiOperation({ summary: "Edit a requirement in a draft version" })
  edit(
    @User() user: CurrentUser,
    @Param("versionId", IdPipe) versionId: string,
    @Param("requirementId", IdPipe) requirementId: string,
    @Body(new ZodPipe(requirementSchema)) input: RequirementInput,
  ) {
    return this.requirements.save(user, versionId, requirementId, input);
  }

  @Delete("requirements/:requirementId")
  @HttpCode(204)
  @ApiOperation({ summary: "Remove a requirement from a draft version" })
  remove(@Param("requirementId", IdPipe) requirementId: string) {
    return this.requirements.remove(requirementId);
  }

  @Get("requirement-options")
  @ApiOperation({ summary: "Published requirements, id and title" })
  options() {
    return this.requirements.options();
  }
}
