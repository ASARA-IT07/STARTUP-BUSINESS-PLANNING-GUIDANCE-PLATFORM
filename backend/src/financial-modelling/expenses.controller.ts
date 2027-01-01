import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from "@nestjs/common";
import { CurrentUser } from "@nestjs/authentication";
import { businessIdOf } from "../prod-servs/prod-servs.helpers.js";
import type { User } from "../users/users.repository.js";
import {
  createExpenseSchema,
  updateExpenseSchema,
  type CreateExpenseBody,
  type UpdateExpenseBody,
} from "./expenses.schemas.js";
import { ExpensesService } from "./expenses.service.js";

// The monthly costs of the signed-in user's business (401 without a valid token).
@Controller("expenses")
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get()
  list(@CurrentUser() user: User) {
    return this.expenses.list(businessIdOf(user));
  }

  @Post()
  create(
    @CurrentUser() user: User,
    @Body({ schema: createExpenseSchema }) body: CreateExpenseBody,
  ) {
    return this.expenses.create(businessIdOf(user), body);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: User,
    @Param("id", ParseUUIDPipe) id: string,
    @Body({ schema: updateExpenseSchema }) body: UpdateExpenseBody,
  ) {
    return this.expenses.update(businessIdOf(user), id, body);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(
    @CurrentUser() user: User,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.expenses.remove(businessIdOf(user), id);
  }
}
