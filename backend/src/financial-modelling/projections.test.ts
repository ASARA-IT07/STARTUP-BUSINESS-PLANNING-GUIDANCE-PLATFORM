import { describe, expect, it } from "vitest";
import { Prisma } from "../generated/prisma/client.js";
import { projectMonths } from "./projections.js";

const d = (value: number) => new Prisma.Decimal(value);

const item = (changes: object = {}) => ({
  sellingPrice: d(150),
  costPrice: d(100),
  expectedMonthlySales: 100,
  monthlyGrowthPercent: d(5),
  projectionMonths: 12,
  ...changes,
});

describe("projectMonths", () => {
  it("grows sales each month and takes off the costs", () => {
    const months = projectMonths([item()], d(2000));
    expect(months).toHaveLength(12);
    // 100, 105 and 110 units, each costing 100, plus 2,000 a month.
    expect(months.slice(0, 3)).toEqual([
      { month: 1, revenue: 15000, expenses: 12000, profit: 3000 },
      { month: 2, revenue: 15750, expenses: 12500, profit: 3250 },
      { month: 3, revenue: 16500, expenses: 13000, profit: 3500 },
    ]);
  });

  it("shows a loss as a negative profit", () => {
    const [first] = projectMonths([item()], d(25000));
    expect(first.profit).toBe(-20000);
  });

  it("adds items together over the longest period", () => {
    const months = projectMonths(
      [
        item({ monthlyGrowthPercent: d(0) }),
        item({ monthlyGrowthPercent: d(0), projectionMonths: 24 }),
      ],
      d(0),
    );
    expect(months).toHaveLength(24);
    expect(months[0].revenue).toBe(30000);
    expect(months[23].revenue).toBe(30000);
  });

  it("lets sales shrink, down to nothing", () => {
    const shrink = (percent: number) =>
      projectMonths([item({ monthlyGrowthPercent: d(percent) })], d(0))[1]
        .revenue;
    expect(shrink(-10)).toBe(90 * 150);
    expect(shrink(-100)).toBe(0);
  });

  it("keeps cents exact", () => {
    const [first] = projectMonths(
      [item({ sellingPrice: d(0.3), costPrice: d(0.1) })],
      d(0.05),
    );
    expect(first).toEqual({
      month: 1,
      revenue: 30,
      expenses: 10.05,
      profit: 19.95,
    });
  });

  it("is empty until an item has assumptions", () => {
    expect(projectMonths([], d(2000))).toEqual([]);
  });
});
