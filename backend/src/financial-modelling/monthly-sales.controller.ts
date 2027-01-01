import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Put,
} from "@nestjs/common";
import { CurrentUser } from "@nestjs/authentication";
import { businessIdOf } from "../prod-servs/prod-servs.helpers.js";
import type { User } from "../users/users.repository.js";
import {
  monthSchema,
  saveMonthlySaleSchema,
  type SaveMonthlySaleBody,
} from "./monthly-sales.schemas.js";
import { MonthlySalesService } from "./monthly-sales.service.js";

// What an item really sold, month by month (401 without a valid token). The
// page reads the months back from GET /api/sales-projections/:itemId.
@Controller("monthly-sales/:itemId/:month")
export class MonthlySalesController {
  constructor(private readonly sales: MonthlySalesService) {}

  /** :month is like 2027-01. Saving a month again replaces its numbers. */
  @Put()
  @HttpCode(204)
  save(
    @CurrentUser() user: User,
    @Param("itemId", ParseUUIDPipe) itemId: string,
    @Param("month", { schema: monthSchema }) month: string,
    @Body({ schema: saveMonthlySaleSchema }) body: SaveMonthlySaleBody,
  ): Promise<void> {
    return this.sales.save(businessIdOf(user), itemId, month, body);
  }

  @Delete()
  @HttpCode(204)
  remove(
    @CurrentUser() user: User,
    @Param("itemId", ParseUUIDPipe) itemId: string,
    @Param("month", { schema: monthSchema }) month: string,
  ): Promise<void> {
    return this.sales.remove(businessIdOf(user), itemId, month);
  }
}
