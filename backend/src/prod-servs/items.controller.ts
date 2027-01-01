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
  Query,
} from "@nestjs/common";
import { CurrentUser } from "@nestjs/authentication";
import type { User } from "../users/users.repository.js";
import { typeFilterSchema, type TypeFilter } from "./categories.schemas.js";
import {
  createItemSchema,
  updateItemSchema,
  type CreateItemBody,
  type UpdateItemBody,
} from "./items.schemas.js";
import { ItemsService } from "./items.service.js";
import { businessIdOf } from "./prod-servs.helpers.js";

// The products and services of the signed-in user's business (401 without a valid token).
@Controller("items")
export class ItemsController {
  constructor(private readonly items: ItemsService) {}

  /** ?type=PRODUCT or ?type=SERVICE; without it, everything. */
  @Get()
  list(
    @CurrentUser() user: User,
    @Query({ schema: typeFilterSchema }) { type }: TypeFilter,
  ) {
    return this.items.list(businessIdOf(user), type);
  }

  @Get(":id")
  find(@CurrentUser() user: User, @Param("id", ParseUUIDPipe) id: string) {
    return this.items.find(businessIdOf(user), id);
  }

  /** 409 if the business already has an item with this code. */
  @Post()
  create(
    @CurrentUser() user: User,
    @Body({ schema: createItemSchema }) body: CreateItemBody,
  ) {
    return this.items.create(businessIdOf(user), body);
  }

  /** Send only the fields that changed. */
  @Patch(":id")
  update(
    @CurrentUser() user: User,
    @Param("id", ParseUUIDPipe) id: string,
    @Body({ schema: updateItemSchema }) body: UpdateItemBody,
  ) {
    return this.items.update(businessIdOf(user), id, body);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(
    @CurrentUser() user: User,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.items.remove(businessIdOf(user), id);
  }
}
