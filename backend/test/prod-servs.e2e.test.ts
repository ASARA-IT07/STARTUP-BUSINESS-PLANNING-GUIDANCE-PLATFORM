import { TokenService } from "@nestjs/authentication";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaService } from "../src/database/prisma.service.js";
import { startApi } from "./api.js";

// Categories, products and services through the real app and test database.
// Needs the containers: docker compose up -d. Test users are deleted afterwards.
describe("Products & Services (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let nextUser = 0;

  type Method = "get" | "post" | "patch" | "delete";

  // A new user with a business, and a short way to call the API as them.
  async function owner() {
    const user = await prisma.user.create({
      data: {
        email: `e2e-prod-servs-${Date.now()}-${nextUser++}@example.com`,
        passwordHash: "not-used",
        fullName: "Nimal",
        business: { create: { name: "Nimal's shop" } },
      },
    });
    const { accessToken } = await app.get(TokenService).issue(user.id);
    const call = (method: Method, path: string, body?: object) => {
      const server = request(app.getHttpServer());
      const sent = server[method](`/api${path}`);
      return sent.set("Authorization", `Bearer ${accessToken}`).send(body);
    };
    const category = async (type = "PRODUCT", name = "Stationery") =>
      (await call("post", "/categories", { type, name }).expect(201)).body
        .id as string;
    return { user, call, category };
  }

  const notebook = (categoryId: string, changes: object = {}) => ({
    type: "PRODUCT",
    categoryId,
    code: "PD_001",
    name: "Notebook",
    sellingPrice: 150,
    costPrice: 100,
    stockQuantity: 100,
    lowStockLevel: 10,
    unit: "Pieces",
    ...changes,
  });

  beforeAll(async () => {
    ({ app } = await startApi());
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { startsWith: "e2e-prod-servs-" } },
    });
    await app.close();
  });

  it("refuses anyone who is not signed in", async () => {
    const server = request(app.getHttpServer());
    await server.get("/api/items").expect(401);
    await server.get("/api/categories").expect(401);
    await server.post("/api/items").send({}).expect(401);
  });

  it("adds, lists, renames and deletes categories", async () => {
    const { call, category } = await owner();
    const id = await category();
    await category("SERVICE", "Repairs");

    const products = await call("get", "/categories?type=PRODUCT").expect(200);
    expect(products.body).toEqual([
      { id, type: "PRODUCT", name: "Stationery" },
    ]);
    expect((await call("get", "/categories")).body).toHaveLength(2);

    await call("patch", `/categories/${id}`, { name: "Books" }).expect(200);
    expect((await call("get", "/categories?type=PRODUCT")).body[0].name).toBe(
      "Books",
    );
    await call("delete", `/categories/${id}`).expect(204);
    await call("delete", `/categories/${id}`).expect(404);
  });

  it("refuses a repeated category, but allows the name for the other type", async () => {
    const { call, category } = await owner();
    await category();
    await call("post", "/categories", {
      type: "PRODUCT",
      name: " Stationery ",
    }).expect(409);
    await category("SERVICE");
  });

  it("saves a product and works out its profit and status", async () => {
    const { call, category } = await owner();
    const categoryId = await category();
    const saved = await call(
      "post",
      "/items",
      notebook(categoryId, { sellingPrice: 150.3, costPrice: 100.1 }),
    ).expect(201);
    expect(saved.body).toMatchObject({
      code: "PD_001",
      description: null,
      category: { id: categoryId, name: "Stationery" },
      sellingPrice: 150.3,
      costPrice: 100.1,
      profitPerUnit: 50.2,
      status: "Active",
    });
    const found = await call("get", `/items/${saved.body.id}`).expect(200);
    expect(found.body).toEqual(saved.body);
  });

  it.each([
    [11, "Active"],
    [10, "Low Stock"],
    [1, "Low Stock"],
    [0, "Out of Stock"],
  ])("with %i left and an alert level of 10 is %s", async (stock, status) => {
    const { call, category } = await owner();
    const item = notebook(await category(), { stockQuantity: stock });
    const saved = await call("post", "/items", item).expect(201);
    expect(saved.body.status).toBe(status);
  });

  it.each([
    [0, 0, "Active"],
    [0, 10, "Out of Stock"],
    [5, 10, "Low Stock"],
  ])(
    "a service with %i left and an alert level of %i is %s",
    async (stockQuantity, lowStockLevel, status) => {
      const { call, category } = await owner();
      const service = notebook(await category("SERVICE", "Repairs"), {
        type: "SERVICE",
        stockQuantity,
        lowStockLevel,
      });
      const saved = await call("post", "/items", service).expect(201);
      expect(saved.body.status).toBe(status);
    },
  );

  it("lists products and services separately", async () => {
    const { call, category } = await owner();
    await call("post", "/items", notebook(await category())).expect(201);
    const service = notebook(await category("SERVICE", "Repairs"), {
      type: "SERVICE",
      code: "SV_001",
      name: "Binding",
    });
    await call("post", "/items", service).expect(201);

    const codes = async (query: string) =>
      (await call("get", `/items${query}`).expect(200)).body.map(
        (item: { code: string }) => item.code,
      );
    expect(await codes("?type=PRODUCT")).toEqual(["PD_001"]);
    expect(await codes("?type=SERVICE")).toEqual(["SV_001"]);
    expect(await codes("")).toEqual(["PD_001", "SV_001"]);
    await call("get", "/items?type=OTHER").expect(400);
  });

  it("edits only the fields that were sent", async () => {
    const { call, category } = await owner();
    const item = notebook(await category(), { description: "A5 ruled" });
    const { id } = (await call("post", "/items", item).expect(201)).body;

    const edited = await call("patch", `/items/${id}`, { sellingPrice: 180 });
    expect(edited.status).toBe(200);
    expect(edited.body).toMatchObject({
      sellingPrice: 180,
      profitPerUnit: 80,
      stockQuantity: 100,
      lowStockLevel: 10,
      description: "A5 ruled",
    });
    const cleared = await call("patch", `/items/${id}`, { description: "" });
    expect(cleared.body.description).toBeNull();
    await call("patch", `/items/${id}`, {}).expect(400);
    await call("patch", `/items/${id}`, { type: "SERVICE" }).expect(400);
  });

  it("deletes an item", async () => {
    const { call, category } = await owner();
    const { id } = (
      await call("post", "/items", notebook(await category())).expect(201)
    ).body;
    await call("delete", `/items/${id}`).expect(204);
    await call("get", `/items/${id}`).expect(404);
  });

  it.each([
    ["an empty name", { name: "  " }],
    ["a negative price", { sellingPrice: -1 }],
    ["a price with 3 decimals", { costPrice: 1.005 }],
    ["a price too big to store", { costPrice: 10_000_000_000 }],
    ["a price sent as text", { sellingPrice: "150" }],
    ["negative stock", { stockQuantity: -1 }],
    ["half an item in stock", { stockQuantity: 1.5 }],
    ["a business id", { businessId: "00000000-0000-4000-8000-000000000000" }],
  ])("refuses %s", async (_, changes) => {
    const { call, category } = await owner();
    const item = notebook(await category(), changes);
    await call("post", "/items", item).expect(400);
    expect((await call("get", "/items")).body).toEqual([]);
  });

  it("refuses a repeated code, when adding and when editing", async () => {
    const { call, category } = await owner();
    const categoryId = await category();
    await call("post", "/items", notebook(categoryId)).expect(201);
    const again = await call("post", "/items", notebook(categoryId));
    expect(again.status).toBe(409);
    expect(again.body.message).toBe("You already have an item with this ID");

    const other = notebook(categoryId, { code: "PD_002" });
    const { id } = (await call("post", "/items", other).expect(201)).body;
    await call("patch", `/items/${id}`, { code: "PD_001" }).expect(409);
  });

  it("refuses a product in a service category", async () => {
    const { call, category } = await owner();
    const services = await category("SERVICE", "Repairs");
    await call("post", "/items", notebook(services)).expect(400);
    const { id } = (
      await call("post", "/items", notebook(await category())).expect(201)
    ).body;
    await call("patch", `/items/${id}`, { categoryId: services }).expect(400);
  });

  it("keeps a category that still has items", async () => {
    const { call, category } = await owner();
    const categoryId = await category();
    await call("post", "/items", notebook(categoryId)).expect(201);
    const refused = await call("delete", `/categories/${categoryId}`);
    expect(refused.status).toBe(409);
    expect(refused.body.message).toMatch(/still has items/);
  });

  it("never shows or changes another business's records", async () => {
    const nimal = await owner();
    const amara = await owner();
    const categoryId = await nimal.category();
    const { id } = (
      await nimal.call("post", "/items", notebook(categoryId)).expect(201)
    ).body;

    expect((await amara.call("get", "/items")).body).toEqual([]);
    expect((await amara.call("get", "/categories")).body).toEqual([]);
    await amara.call("get", `/items/${id}`).expect(404);
    await amara.call("patch", `/items/${id}`, { name: "Mine" }).expect(404);
    await amara.call("delete", `/items/${id}`).expect(404);
    await amara
      .call("patch", `/categories/${categoryId}`, { name: "Mine" })
      .expect(404);
    await amara.call("delete", `/categories/${categoryId}`).expect(404);
    await amara.call("post", "/items", notebook(categoryId)).expect(400);

    // Nimal's item is untouched, and both may use the same code.
    expect((await nimal.call("get", `/items/${id}`)).body.name).toBe(
      "Notebook",
    );
    await amara
      .call("post", "/items", notebook(await amara.category()))
      .expect(201);
  });

  it("answers 400 for an id that is not an id", async () => {
    const { call } = await owner();
    await call("get", "/items/abc").expect(400);
    await call("delete", "/categories/abc").expect(400);
  });
});
