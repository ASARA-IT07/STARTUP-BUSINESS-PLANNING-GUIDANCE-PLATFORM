import { Controller, Get, HttpCode, Param, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import type { CurrentUser } from "../auth/current-user.js";
import { Roles, User } from "../auth/decorators.js";
import { IdPipe } from "../common/input.js";
import { ChecklistService } from "./checklist.service.js";

// The business ownership guard applies to every address here.
@ApiTags("checklist")
@Roles("OWNER")
@Controller("businesses/:businessId/checklist")
export class ChecklistController {
  constructor(private readonly checklist: ChecklistService) {}

  @Get()
  @ApiOperation({ summary: "Brings the checklist up to date and returns it" })
  list(@User() user: CurrentUser, @Param("businessId") businessId: string) {
    return this.checklist.list(user, businessId);
  }

  @Get(":requirementId")
  @ApiOperation({ summary: "One requirement on your checklist" })
  get(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Param("requirementId", IdPipe) requirementId: string,
  ) {
    return this.checklist.get(user, businessId, requirementId);
  }

  @Post(":requirementId/confirm")
  @HttpCode(200)
  @ApiOperation({ summary: "Owner confirms it is done" })
  confirm(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Param("requirementId", IdPipe) requirementId: string,
  ) {
    return this.checklist.setCompletion(user, businessId, requirementId, true);
  }

  @Post(":requirementId/reopen")
  @HttpCode(200)
  @ApiOperation({ summary: "Owner undoes a confirmation" })
  reopen(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Param("requirementId", IdPipe) requirementId: string,
  ) {
    return this.checklist.setCompletion(user, businessId, requirementId, false);
  }
}
