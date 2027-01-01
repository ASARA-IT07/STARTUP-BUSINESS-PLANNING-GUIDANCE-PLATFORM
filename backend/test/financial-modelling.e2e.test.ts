import { TokenService } from "@nestjs/authentication";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaService } from "../src/database/prisma.service.js";
import { addMonths, monthOf } from "../src/financial-modelling/months.js";
import { startApi } from "./api.js";

// Sales assumptions, expenses and projections through the real app and test
// database. Needs the containers: docker compose up -d.
describe("Financial Modelling (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let nextUser = 0;

  type Method = "get" | "post" | "put" | "patch" | "delete";

  // A new user whose business sells one notebook, and a way to call the API as them.
  async function owner() {
    const user = await prisma.user.create({
      data: {
        email: `e2e-money-${Date.now()}-${nextUser++}@example.com`,
        passwordHash: "not-used",
        fullName: "Nimal",
        business: { create: { name: "Nimal's shop" } },
      },
      include: { business: true },
    });
    const businessId = user.business!.id;
    const category = await prisma.category.create({
      data: { businessId, type: "PRODUCT", name: "Stationery" },
    });
    const item = await prisma.item.create({
      data: {
        businessId,
        categoryId: category.id,
        type: "PRODUCT",
        code: "PD_001",
        name: "Notebook",
        sellingPrice: 120,
        costPrice: 100,
        unit: "Pieces",
      },
    });
    const { accessToken } = await app.get(TokenService).issue(user.id);
    const call = (method: Method, path: string, body?: object) => {
      const server = request(app.getHttpServer());
      const sent = server[method](`/api${path}`);
      return sent.set("Authorization", `Bearer ${accessToken}`).send(body);
    };
    return { call, itemId: item.id };
  }

  const numbers = {
    sellingPrice: 150,
    expectedMonthlySales: 100,
    monthlyGrowthPercent: 5,
    projectionMonths: 12,
  };

  beforeAll(async () => {
    ({ app } = await startApi());
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { startsWith: "e2e-money-" } },
    });
    await app.close();
  });

  it.each(["/sales-assumptions", "/expenses", "/sales-projections"])(
    "refuses anyone who is not signed in: %s",
    async (path) => {
      await request(app.getHttpServer()).get(`/api${path}`).expect(401);
    },
  );

  it("saves assumptions, and the price on the item itself", async () => {
    const { call, itemId } = await owner();
    const path = `/sales-assumptions/${itemId}`;
    const saved = await call("put", path, numbers).expect(200);
    expect(saved.body).toEqual({
      item: { id: itemId, type: "PRODUCT", code: "PD_001", name: "Notebook" },
      ...numbers,
      source: "MANUAL",
      aiReason: null,
    });
    const item = await call("get", `/items/${itemId}`).expect(200);
    expect(item.body).toMatchObject({ sellingPrice: 150, profitPerUnit: 50 });

    // Saving again replaces the numbers instead of adding a second set.
    await call("put", path, { ...numbers, projectionMonths: 24 }).expect(200);
    const list = await call("get", "/sales-assumptions").expect(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].projectionMonths).toBe(24);
  });

  it.each([
    ["negative sales", { expectedMonthlySales: -1 }],
    ["half a sale", { expectedMonthlySales: 1.5 }],
    ["growth above 100%", { monthlyGrowthPercent: 101 }],
    ["growth below -100%", { monthlyGrowthPercent: -101 }],
    ["a period that is not on the form", { projectionMonths: 13 }],
    ["a negative price", { sellingPrice: -1 }],
  ])("refuses %s, and changes nothing", async (_, changes) => {
    const { call, itemId } = await owner();
    const body = { ...numbers, ...changes };
    await call("put", `/sales-assumptions/${itemId}`, body).expect(400);
    expect((await call("get", "/sales-assumptions")).body).toEqual([]);
    expect((await call("get", `/items/${itemId}`)).body.sellingPrice).toBe(120);
  });

  it("adds, edits, lists and deletes expenses", async () => {
    const { call } = await owner();
    const rent = { name: "Rent", monthlyAmount: 2000.5 };
    const { id } = (await call("post", "/expenses", rent).expect(201)).body;
    expect((await call("get", "/expenses").expect(200)).body).toEqual([
      { id, ...rent },
    ]);
    const edited = await call("patch", `/expenses/${id}`, {
      monthlyAmount: 2500,
    }).expect(200);
    expect(edited.body).toEqual({ id, name: "Rent", monthlyAmount: 2500 });

    await call("patch", `/expenses/${id}`, {}).expect(400);
    await call("patch", `/expenses/${id}`, { paid: true }).expect(400);
    await call("post", "/expenses", { ...rent, name: " " }).expect(400);
    await call("post", "/expenses", { ...rent, monthlyAmount: -1 }).expect(400);

    await call("delete", `/expenses/${id}`).expect(204);
    await call("delete", `/expenses/${id}`).expect(404);
  });

  it("projects each month from the saved numbers", async () => {
    const { call, itemId } = await owner();
    expect((await call("get", "/sales-projections")).body).toEqual([]);

    await call("put", `/sales-assumptions/${itemId}`, numbers).expect(200);
    await call("post", "/expenses", { name: "Rent", monthlyAmount: 1500 });
    await call("post", "/expenses", { name: "Internet", monthlyAmount: 500 });
    const months = await call("get", "/sales-projections").expect(200);
    expect(months.body).toHaveLength(12);
    expect(months.body.slice(0, 2)).toEqual([
      { month: 1, revenue: 15000, expenses: 12000, profit: 3000 },
      { month: 2, revenue: 15750, expenses: 12500, profit: 3250 },
    ]);

    await call("delete", `/sales-assumptions/${itemId}`).expect(204);
    await call("delete", `/sales-assumptions/${itemId}`).expect(404);
    expect((await call("get", "/sales-projections")).body).toEqual([]);
    await call("get", `/items/${itemId}`).expect(200);
  });

  describe("monthly sales", () => {
    const now = monthOf(new Date());
    const lastMonth = addMonths(now, -1);
    const sold = { unitsSold: 40, extraCosts: 500 };

    it("replaces the forecast of a month with what was sold", async () => {
      const { call, itemId } = await owner();
      const projection = `/sales-projections/${itemId}`;
      expect((await call("get", projection).expect(200)).body).toEqual({
        hasForecast: false,
        months: [],
      });
      await call("put", `/sales-assumptions/${itemId}`, numbers).expect(200);
      await call("put", `/monthly-sales/${itemId}/${now}`, sold).expect(204);
      await call("put", `/monthly-sales/${itemId}/${lastMonth}`, sold).expect(
        204,
      );

      const { body } = await call("get", projection).expect(200);
      expect(body.hasForecast).toBe(true);
      expect(body.months).toHaveLength(13);
      expect(body.months[0]).toMatchObject({
        month: lastMonth,
        kind: "actual",
      });
      expect(body.months[1]).toEqual({
        month: now,
        kind: "actual",
        unitsSold: 40,
        sellingPrice: 150,
        costPrice: 100,
        extraCosts: 500,
        revenue: 6000,
        expenses: 4500,
        profit: 1500,
      });
      expect(body.months[2]).toMatchObject({
        month: addMonths(now, 1),
        kind: "forecast",
        unitsSold: 105,
      });
    });

    it("corrects a month, but keeps the price of the time", async () => {
      const { call, itemId } = await owner();
      const path = `/monthly-sales/${itemId}/${lastMonth}`;
      await call("put", path, sold).expect(204);
      await call("patch", `/items/${itemId}`, { sellingPrice: 999 });
      await call("put", path, { unitsSold: 10, extraCosts: 0 }).expect(204);

      const { body } = await call("get", `/sales-projections/${itemId}`);
      expect(body.months).toHaveLength(1);
      expect(body.months[0]).toMatchObject({ unitsSold: 10, revenue: 1200 });

      await call("delete", path).expect(204);
      await call("delete", path).expect(404);
    });

    it.each([
      ["a month that has not started", addMonths(now, 1), {}],
      ["a month over 5 years ago", addMonths(now, -61), {}],
      ["a month that does not exist", "2026-13", {}],
      ["negative units", lastMonth, { unitsSold: -1 }],
      ["half a unit", lastMonth, { unitsSold: 1.5 }],
      ["negative costs", lastMonth, { extraCosts: -1 }],
    ])("refuses %s", async (_, month, changes) => {
      const { call, itemId } = await owner();
      const body = { ...sold, ...changes };
      await call("put", `/monthly-sales/${itemId}/${month}`, body).expect(400);
      const saved = await call("get", `/sales-projections/${itemId}`);
      expect(saved.body.months).toEqual([]);
    });

    it("never shows or changes another business's months", async () => {
      const nimal = await owner();
      const amara = await owner();
      const path = `/monthly-sales/${nimal.itemId}/${lastMonth}`;
      const projection = `/sales-projections/${nimal.itemId}`;
      await nimal.call("put", path, sold).expect(204);

      await amara.call("get", projection).expect(404);
      await amara.call("put", path, { ...sold, unitsSold: 1 }).expect(404);
      await amara.call("delete", path).expect(404);
      const { body } = await nimal.call("get", projection).expect(200);
      expect(body.months[0].unitsSold).toBe(40);
      await request(app.getHttpServer()).get(`/api${projection}`).expect(401);
      await request(app.getHttpServer()).put(`/api${path}`).expect(401);
    });
  });

  it("never shows or changes another business's numbers", async () => {
    const nimal = await owner();
    const amara = await owner();
    const path = `/sales-assumptions/${nimal.itemId}`;
    await nimal.call("put", path, numbers).expect(200);
    const rent = { name: "Rent", monthlyAmount: 2000 };
    const { id } = (await nimal.call("post", "/expenses", rent)).body;

    for (const list of [
      "/sales-assumptions",
      "/expenses",
      "/sales-projections",
    ])
      expect((await amara.call("get", list).expect(200)).body).toEqual([]);
    await amara.call("put", path, { ...numbers, sellingPrice: 1 }).expect(404);
    await amara.call("delete", path).expect(404);
    await amara.call("patch", `/expenses/${id}`, { name: "Mine" }).expect(404);
    await amara.call("delete", `/expenses/${id}`).expect(404);

    const kept = await nimal.call("get", "/sales-assumptions");
    expect(kept.body[0].sellingPrice).toBe(150);
    expect((await nimal.call("get", "/expenses")).body).toHaveLength(1);
  });
});
