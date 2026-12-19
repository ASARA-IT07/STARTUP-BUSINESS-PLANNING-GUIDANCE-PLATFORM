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
import {
  actionSchema,
  createActionSchema,
  statusSchema,
  type ActionDetails,
  type NewAction,
  type StatusChange,
} from "./action.schemas.js";
import { ActionsService } from "./actions.service.js";

// The business ownership guard applies to every address here.
@ApiTags("actions")
@Roles("OWNER")
@Controller("businesses/:businessId/actions")
export class ActionsController {
  constructor(private readonly actions: ActionsService) {}

  @Get()
  @ApiOperation({ summary: "This business's action plan" })
  list(@Param("businessId") businessId: string) {
    return this.actions.list(businessId);
  }

  @Post()
  @ZodBody(createActionSchema)
  @ApiOperation({ summary: "Adds an action" })
  create(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Body(new ZodPipe(createActionSchema)) body: NewAction,
  ) {
    return this.actions.create(user, businessId, body);
  }

  @Put(":actionId")
  @ZodBody(actionSchema)
  @ApiOperation({ summary: "Edits an action" })
  update(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Param("actionId", IdPipe) actionId: string,
    @Body(new ZodPipe(actionSchema)) body: ActionDetails,
  ) {
    return this.actions.update(user, businessId, actionId, body);
  }

  @Put(":actionId/status")
  @ZodBody(statusSchema)
  @ApiOperation({ summary: "Never changes a requirement" })
  setStatus(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Param("actionId", IdPipe) actionId: string,
    @Body(new ZodPipe(statusSchema)) body: StatusChange,
  ) {
    return this.actions.setStatus(user, businessId, actionId, body);
  }

  @Delete(":actionId")
  @HttpCode(204)
  @ApiOperation({ summary: "Deletes an action" })
  remove(
    @Param("businessId") businessId: string,
    @Param("actionId", IdPipe) actionId: string,
  ) {
    return this.actions.remove(businessId, actionId);
  }
}
