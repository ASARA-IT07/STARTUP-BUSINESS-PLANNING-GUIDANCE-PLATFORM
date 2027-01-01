import { describe, expect, it } from "vitest";
import { Prisma } from "../generated/prisma/client.js";
import { addMonths, monthOf } from "./months.js";
import { projectItem, projectMonths } from "./projections.js";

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

describe("projectItem", () => {
  const prices = { sellingPrice: d(150), costPrice: d(100) };
  const plan = {
    startMonth: "2026-11",
    expectedMonthlySales: 100,
    monthlyGrowthPercent: d(5),
    projectionMonths: 12,
  };
  const sale = (month: string, changes: object = {}) => ({
    ...prices,
    month,
    unitsSold: 40,
    extraCosts: d(0),
    ...changes,
  });

  it("follows the plan across the new year", () => {
    const months = projectItem(prices, plan, []);
    expect(months).toHaveLength(12);
    expect(months.slice(0, 3).map((m) => [m.month, m.unitsSold])).toEqual([
      ["2026-11", 100],
      ["2026-12", 105],
      ["2027-01", 110],
    ]);
    expect(months.every((m) => m.kind === "forecast")).toBe(true);
  });

  it("replaces only the recorded month, with its own prices and extra costs", () => {
    const changes = { sellingPrice: d(120), extraCosts: d(1000) };
    const months = projectItem(prices, plan, [sale("2026-12", changes)]);
    expect(months).toHaveLength(12);
    expect(months[1]).toEqual({
      month: "2026-12",
      kind: "actual",
      unitsSold: 40,
      sellingPrice: 120,
      costPrice: 100,
      extraCosts: 1000,
      revenue: 4800,
      expenses: 5000,
      profit: -200,
    });
    expect(months[2]).toMatchObject({ kind: "forecast", unitsSold: 110 });
  });

  it("puts months outside the plan in order, and invents none between", () => {
    const months = projectItem(prices, plan, [
      sale("2027-12"),
      sale("2026-08"),
    ]);
    expect(months).toHaveLength(14);
    expect(months[0].month).toBe("2026-08");
    expect(months[1].month).toBe("2026-11");
    expect(months[13].month).toBe("2027-12");
  });

  it("shows only recorded months while there is no plan", () => {
    expect(projectItem(prices, null, [])).toEqual([]);
    expect(projectItem(prices, null, [sale("2026-12")])).toHaveLength(1);
  });
});

describe("months", () => {
  it("counts across years, both ways", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2027-01", -1)).toBe("2026-12");
    expect(addMonths("2027-01", -60)).toBe("2022-01");
  });

  it("uses the date in Sri Lanka", () => {
    expect(monthOf(new Date("2026-12-31T18:29:00Z"))).toBe("2026-12");
    expect(monthOf(new Date("2026-12-31T18:30:00Z"))).toBe("2027-01");
  });
});
