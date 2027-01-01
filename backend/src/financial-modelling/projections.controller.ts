import { Controller, Get, Param, ParseUUIDPipe } from "@nestjs/common";
import { CurrentUser } from "@nestjs/authentication";
import { Prisma } from "../generated/prisma/client.js";
import { businessIdOf } from "../prod-servs/prod-servs.helpers.js";
import type { User } from "../users/users.repository.js";
import { ExpensesService } from "./expenses.service.js";
import { MonthlySalesService } from "./monthly-sales.service.js";
import { projectMonths, type ProjectedMonth } from "./projections.js";
import { SalesAssumptionsService } from "./sales-assumptions.service.js";

// The Sales Projections graph. Worked out on every request, never stored, so it
// always matches the latest prices, assumptions and expenses.
@Controller("sales-projections")
export class ProjectionsController {
  constructor(
    private readonly assumptions: SalesAssumptionsService,
    private readonly expenses: ExpensesService,
    private readonly monthlySales: MonthlySalesService,
  ) {}

  /** One item: its recorded months, and the forecast for the others. */
  @Get(":itemId")
  projectItem(
    @CurrentUser() user: User,
    @Param("itemId", ParseUUIDPipe) itemId: string,
  ) {
    return this.monthlySales.project(businessIdOf(user), itemId);
  }

  /** The whole business, with its regular expenses. An empty list until at least one item has sales assumptions. */
  @Get()
  async project(@CurrentUser() user: User): Promise<ProjectedMonth[]> {
    const businessId = businessIdOf(user);
    const [rows, expenses] = await Promise.all([
      this.assumptions.rows(businessId),
      this.expenses.list(businessId),
    ]);
    const monthlyExpenses = expenses.reduce(
      (sum, expense) => sum.plus(expense.monthlyAmount),
      new Prisma.Decimal(0),
    );
    return projectMonths(
      rows.map(({ item, ...row }) => ({
        ...row,
        sellingPrice: item.sellingPrice,
        costPrice: item.costPrice,
      })),
      monthlyExpenses,
    );
  }
}
