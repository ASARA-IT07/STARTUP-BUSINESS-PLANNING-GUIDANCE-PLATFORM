import { Prisma } from "../generated/prisma/client.js";

type Decimal = Prisma.Decimal;

export type ProjectedItem = {
  sellingPrice: Decimal;
  costPrice: Decimal;
  /** Units sold in the first month. */
  expectedMonthlySales: number;
  monthlyGrowthPercent: Decimal;
  projectionMonths: number;
};

export type ProjectedMonth = {
  /** 1 is the first month. */
  month: number;
  revenue: number;
  /** Cost of the units sold, plus the regular monthly expenses. */
  expenses: number;
  /** Negative means a loss. */
  profit: number;
};

/**
 * The sales projection, month by month. Growth builds on the month before:
 * 100 units growing 5% are 100, 105, 110 (110.25, rounded to whole units).
 * It runs for the longest period chosen, and every item counts in every month;
 * otherwise sales would seem to drop where a shorter period ends.
 */
export function projectMonths(
  items: ProjectedItem[],
  monthlyExpenses: Decimal,
): ProjectedMonth[] {
  const length = Math.max(0, ...items.map((item) => item.projectionMonths));
  return Array.from({ length }, (_, index) => {
    let revenue = new Prisma.Decimal(0);
    let expenses = monthlyExpenses;
    for (const item of items) {
      const growth = item.monthlyGrowthPercent.div(100).plus(1);
      const units = growth.pow(index).times(item.expectedMonthlySales).round();
      revenue = revenue.plus(units.times(item.sellingPrice));
      expenses = expenses.plus(units.times(item.costPrice));
    }
    return {
      month: index + 1,
      revenue: revenue.toNumber(),
      expenses: expenses.toNumber(),
      profit: revenue.minus(expenses).toNumber(),
    };
  });
}
