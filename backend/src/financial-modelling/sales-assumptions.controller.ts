import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Put,
} from "@nestjs/common";
import { CurrentUser } from "@nestjs/authentication";
import { businessIdOf } from "../prod-servs/prod-servs.helpers.js";
import type { User } from "../users/users.repository.js";
import {
  saveAssumptionSchema,
  type SaveAssumptionBody,
} from "./sales-assumptions.schemas.js";
import { SalesAssumptionsService } from "./sales-assumptions.service.js";

// Expected sales of each item (401 without a valid token). One set per item, so
// the address uses the item's id and saving again replaces the old numbers.
@Controller("sales-assumptions")
export class SalesAssumptionsController {
  constructor(private readonly assumptions: SalesAssumptionsService) {}

  @Get()
  list(@CurrentUser() user: User) {
    return this.assumptions.list(businessIdOf(user));
  }

  @Put(":itemId")
  save(
    @CurrentUser() user: User,
    @Param("itemId", ParseUUIDPipe) itemId: string,
    @Body({ schema: saveAssumptionSchema }) body: SaveAssumptionBody,
  ) {
    return this.assumptions.save(businessIdOf(user), itemId, body);
  }

  @Delete(":itemId")
  @HttpCode(204)
  remove(
    @CurrentUser() user: User,
    @Param("itemId", ParseUUIDPipe) itemId: string,
  ): Promise<void> {
    return this.assumptions.remove(businessIdOf(user), itemId);
  }
}
