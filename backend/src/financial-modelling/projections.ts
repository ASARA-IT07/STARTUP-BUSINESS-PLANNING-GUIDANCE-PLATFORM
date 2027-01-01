import { Prisma } from "../generated/prisma/client.js";
import { addMonths } from "./months.js";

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

type Growth = Pick<
  ProjectedItem,
  "expectedMonthlySales" | "monthlyGrowthPercent"
>;

/**
 * Expected units in a month of the plan; index 0 is its first month. Growth
 * builds on the month before: 100 units growing 5% are 100, 105, 110 (110.25,
 * rounded to whole units).
 */
function plannedUnits(plan: Growth, index: number): Decimal {
  const growth = plan.monthlyGrowthPercent.div(100).plus(1);
  return growth.pow(index).times(plan.expectedMonthlySales).round();
}

/**
 * The sales projection of the whole business, month by month. It runs for the longest period chosen, and every item counts in every month;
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
      const units = plannedUnits(item, index);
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

type Prices = { sellingPrice: Decimal; costPrice: Decimal };

export type SalesPlan = Growth & {
  projectionMonths: number;
  /** The first month of the plan, like "2027-01". */
  startMonth: string;
};

export type RecordedMonth = Prices & {
  month: string;
  unitsSold: number;
  extraCosts: Decimal;
};

export type ItemMonth = {
  /** Like "2027-01". */
  month: string;
  /** actual: saved by the owner. forecast: worked out from the plan. */
  kind: "actual" | "forecast";
  unitsSold: number;
  sellingPrice: number;
  costPrice: number;
  extraCosts: number;
  revenue: number;
  expenses: number;
  /** Negative means a loss. */
  profit: number;
};

/**
 * One item's months in order: what was recorded, and the plan for every other
 * month of the projection. A recorded month replaces the plan for that month
 * and leaves the other months alone. Months before the plan that were not
 * recorded are left out, because nothing is known about them.
 */
export function projectItem(
  prices: Prices,
  plan: SalesPlan | null,
  recorded: RecordedMonth[],
): ItemMonth[] {
  const months = new Map<string, ItemMonth>();
  for (let index = 0; plan && index < plan.projectionMonths; index++) {
    const month = addMonths(plan.startMonth, index);
    months.set(
      month,
      toItemMonth("forecast", {
        ...prices,
        month,
        unitsSold: plannedUnits(plan, index).toNumber(),
        extraCosts: new Prisma.Decimal(0),
      }),
    );
  }
  for (const sale of recorded)
    months.set(sale.month, toItemMonth("actual", sale));
  return [...months.values()].sort((a, b) => a.month.localeCompare(b.month));
}

function toItemMonth(kind: ItemMonth["kind"], sale: RecordedMonth): ItemMonth {
  const revenue = sale.sellingPrice.times(sale.unitsSold);
  const expenses = sale.costPrice.times(sale.unitsSold).plus(sale.extraCosts);
  return {
    month: sale.month,
    kind,
    unitsSold: sale.unitsSold,
    sellingPrice: sale.sellingPrice.toNumber(),
    costPrice: sale.costPrice.toNumber(),
    extraCosts: sale.extraCosts.toNumber(),
    revenue: revenue.toNumber(),
    expenses: expenses.toNumber(),
    profit: revenue.minus(expenses).toNumber(),
  };
}
