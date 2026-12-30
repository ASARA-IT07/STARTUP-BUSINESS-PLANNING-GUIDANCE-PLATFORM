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
  deadlineSchema,
  doneSchema,
  reminderSchema,
  type DeadlineDetails,
  type Done,
  type NewReminder,
} from "./deadline.schemas.js";
import { DeadlinesService } from "./deadlines.service.js";
import { RemindersService } from "./reminders.service.js";

// The business ownership guard applies to every address here.
@ApiTags("deadlines")
@Roles("OWNER")
@Controller("businesses/:businessId")
export class DeadlinesController {
  constructor(
    private readonly deadlines: DeadlinesService,
    private readonly reminders: RemindersService,
  ) {}

  @Get("deadlines")
  @ApiOperation({
    summary: "Statutory dates come only from a published date rule",
  })
  list(@User() user: CurrentUser, @Param("businessId") businessId: string) {
    return this.deadlines.list(user, businessId);
  }

  @Post("deadlines")
  @ZodBody(deadlineSchema)
  @ApiOperation({ summary: "Adds your own deadline" })
  create(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Body(new ZodPipe(deadlineSchema)) body: DeadlineDetails,
  ) {
    return this.deadlines.create(user, businessId, body);
  }

  @Put("deadlines/:deadlineId")
  @ZodBody(deadlineSchema)
  @ApiOperation({ summary: "Edits your own deadline" })
  update(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Param("deadlineId", IdPipe) deadlineId: string,
    @Body(new ZodPipe(deadlineSchema)) body: DeadlineDetails,
  ) {
    return this.deadlines.update(user, businessId, deadlineId, body);
  }

  @Put("deadlines/:deadlineId/done")
  @ZodBody(doneSchema)
  @ApiOperation({ summary: "Ticks or unticks your own deadline" })
  setDone(
    @Param("businessId") businessId: string,
    @Param("deadlineId", IdPipe) deadlineId: string,
    @Body(new ZodPipe(doneSchema)) body: Done,
  ) {
    return this.deadlines.setDone(businessId, deadlineId, body.done);
  }

  @Delete("deadlines/:deadlineId")
  @HttpCode(204)
  @ApiOperation({ summary: "Deletes your own deadline" })
  remove(
    @Param("businessId") businessId: string,
    @Param("deadlineId", IdPipe) deadlineId: string,
  ) {
    return this.deadlines.remove(businessId, deadlineId);
  }

  @Get("reminders")
  @ApiOperation({ summary: "Your reminders for this business" })
  listReminders(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
  ) {
    return this.reminders.list(user, businessId);
  }

  @Post("reminders")
  @ZodBody(reminderSchema)
  @ApiOperation({ summary: "Adds a reminder, shown in the app" })
  createReminder(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Body(new ZodPipe(reminderSchema)) body: NewReminder,
  ) {
    return this.reminders.create(user, businessId, body);
  }

  @Post("reminders/:reminderId/dismiss")
  @HttpCode(200)
  @ApiOperation({ summary: "Marks a reminder as read" })
  dismiss(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Param("reminderId", IdPipe) reminderId: string,
  ) {
    return this.reminders.dismiss(user, businessId, reminderId);
  }

  @Delete("reminders/:reminderId")
  @HttpCode(204)
  @ApiOperation({ summary: "Deletes a reminder" })
  removeReminder(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Param("reminderId", IdPipe) reminderId: string,
  ) {
    return this.reminders.remove(user, businessId, reminderId);
  }
}
