import { Module } from "@nestjs/common";
import { ExpensesController } from "./expenses.controller.js";
import { ExpensesService } from "./expenses.service.js";
import { ProjectionsController } from "./projections.controller.js";
import { SalesAssumptionsController } from "./sales-assumptions.controller.js";
import { SalesAssumptionsService } from "./sales-assumptions.service.js";

// Financial Modelling: expected sales, monthly expenses and the projections.
@Module({
  controllers: [
    SalesAssumptionsController,
    ExpensesController,
    ProjectionsController,
  ],
  providers: [SalesAssumptionsService, ExpensesService],
})
export class FinancialModellingModule {}
