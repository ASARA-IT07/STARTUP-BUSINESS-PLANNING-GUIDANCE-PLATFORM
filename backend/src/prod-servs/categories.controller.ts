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
import {
  createCategorySchema,
  typeFilterSchema,
  updateCategorySchema,
  type CreateCategoryBody,
  type TypeFilter,
  type UpdateCategoryBody,
} from "./categories.schemas.js";
import { CategoriesService } from "./categories.service.js";
import { businessIdOf } from "./prod-servs.helpers.js";

// The categories of the signed-in user's business (401 without a valid token).
@Controller("categories")
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  list(
    @CurrentUser() user: User,
    @Query({ schema: typeFilterSchema }) { type }: TypeFilter,
  ) {
    return this.categories.list(businessIdOf(user), type);
  }

  /** 409 if the business already has this category. */
  @Post()
  create(
    @CurrentUser() user: User,
    @Body({ schema: createCategorySchema }) body: CreateCategoryBody,
  ) {
    return this.categories.create(businessIdOf(user), body);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: User,
    @Param("id", ParseUUIDPipe) id: string,
    @Body({ schema: updateCategorySchema }) body: UpdateCategoryBody,
  ) {
    return this.categories.update(businessIdOf(user), id, body);
  }

  /** 409 while items still use the category. */
  @Delete(":id")
  @HttpCode(204)
  remove(
    @CurrentUser() user: User,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.categories.remove(businessIdOf(user), id);
  }
}
