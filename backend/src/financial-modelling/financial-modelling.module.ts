import { Module } from "@nestjs/common";
import { ExpensesController } from "./expenses.controller.js";
import { ExpensesService } from "./expenses.service.js";
import { MonthlySalesController } from "./monthly-sales.controller.js";
import { MonthlySalesService } from "./monthly-sales.service.js";
import { ProjectionsController } from "./projections.controller.js";
import { SalesAssumptionsController } from "./sales-assumptions.controller.js";
import { SalesAssumptionsService } from "./sales-assumptions.service.js";

// Financial Modelling: expected sales, monthly sales, expenses and the projections.
@Module({
  controllers: [
    SalesAssumptionsController,
    ExpensesController,
    MonthlySalesController,
    ProjectionsController,
  ],
  providers: [SalesAssumptionsService, ExpensesService, MonthlySalesService],
})
export class FinancialModellingModule {}
