import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { A, B } from "../prisma/demo-data.js";
import { seed } from "../prisma/seed.js";
import { testClient } from "./database.js";

const db = testClient();
const counts = () =>
  Promise.all([
    db.legalSource.count(),
    db.sourceVersion.count(),
    db.requirementRevision.count(),
    db.checklistItem.count(),
    db.evidence.count(),
    db.deadline.count(),
    db.templateVersion.count(),
    db.message.count(),
    db.historyEntry.count(),
  ]);

beforeAll(() => seed(db));
afterAll(() => db.$disconnect());

describe("demo seed", () => {
  it("adds nothing when run a second time", async () => {
    const first = await counts();
    await seed(db);
    expect(await counts()).toEqual(first);
    expect(first).toEqual([5, 6, 8, 11, 3, 4, 3, 4, 20]);
  });

  it("marks all content as demo", async () => {
    const real = { where: { isDemo: false } };
    expect(await db.legalSource.count(real)).toBe(0);
    expect(await db.requirementRevision.count(real)).toBe(0);
    expect(await db.checklistItem.count(real)).toBe(0);
  });

  it("gives each business its own evidence", async () => {
    for (const businessId of [A, B]) {
      const rows = await db.evidence.findMany({
        where: { businessId },
        include: { item: true },
      });
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.every((r) => r.item.businessId === businessId)).toBe(true);
    }
  });

  it("links templates to their requirements", async () => {
    const found = await db.templateVersion.findMany({
      include: { requirements: true },
    });
    expect(found.every((t) => t.requirements.length === 1)).toBe(true);
  });
});
