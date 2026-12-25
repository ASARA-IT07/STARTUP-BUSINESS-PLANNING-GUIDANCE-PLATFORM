import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { B, demoId } from "../prisma/demo-data.js";
import { seed } from "../prisma/seed.js";
import { testClient } from "./database.js";

// Each case tries to store bad data; the database itself must refuse.
const db = testClient();
beforeAll(() => seed(db));
afterAll(() => db.$disconnect());

const by = { createdBy: "test" };
const review = {
  ...by,
  targetType: "source_version",
  targetId: demoId("ver-reg-1"),
} as const;
const wrongBusiness = {
  ...by,
  businessId: B,
  type: "internal",
  title: "Wrong business",
  dueDate: new Date("2030-01-01"),
} as const;

describe("database rules", () => {
  it("allows one published version per source", async () => {
    await expect(
      db.sourceVersion.update({
        where: { id: demoId("ver-reg-1") },
        data: { status: "Published" },
      }),
    ).rejects.toThrow(/unique/i);
  });

  it("refuses self-review", async () => {
    await expect(
      db.sourceVersion.update({
        where: { id: demoId("ver-waste-1") },
        data: { reviewedBy: "demo-person-b" },
      }),
    ).rejects.toThrow(/SourceVersion_no_self_review/);
    await expect(
      db.reviewDecision.create({
        data: {
          ...review,
          submitterId: "same",
          reviewerId: "same",
          decision: "approved",
          comment: "",
        },
      }),
    ).rejects.toThrow(/ReviewDecision_no_self_review/);
  });

  it("requires a comment when returning", async () => {
    await expect(
      db.reviewDecision.create({
        data: {
          ...review,
          submitterId: "one",
          reviewerId: "two",
          decision: "returned",
          comment: "  ",
        },
      }),
    ).rejects.toThrow(/ReviewDecision_return_needs_comment/);
  });

  it("requires a citation on a statutory deadline", async () => {
    await expect(
      db.deadline.create({
        data: { ...wrongBusiness, type: "statutory" },
      }),
    ).rejects.toThrow(/Deadline_statutory_cited/);
  });

  it("keeps evidence on the same business as its checklist item", async () => {
    await expect(
      db.evidence.create({
        data: {
          ...by,
          businessId: B,
          checklistItemId: demoId("item-a3"),
          ruleKey: "ev-premises",
          title: "Wrong business",
          description: "",
          category: "Other",
          referenceNo: "",
        },
      }),
    ).rejects.toThrow(/foreign key/i);
  });

  it("keeps a deadline off another business's action", async () => {
    await expect(
      db.deadline.create({
        data: { ...wrongBusiness, actionId: demoId("act-a1") },
      }),
    ).rejects.toThrow(/foreign key/i);
  });

  it("ties a completion date to the Completed status", async () => {
    await expect(
      db.checklistItem.update({
        where: { id: demoId("item-a4") },
        data: { status: "Completed" },
      }),
    ).rejects.toThrow(/ChecklistItem_completed_at/);
  });

  it("never changes or deletes an audit entry", async () => {
    const entry = await db.auditEntry.create({
      data: {
        actorId: "test",
        role: "OWNER",
        action: "Confirmed complete",
        entityType: "requirement",
        entityId: "x",
        label: "Test",
      },
    });
    const where = { id: entry.id };
    await expect(
      db.auditEntry.update({ where, data: { label: "Changed" } }),
    ).rejects.toThrow(/append-only/);
    await expect(db.auditEntry.delete({ where })).rejects.toThrow(
      /append-only/,
    );
    await expect(db.$executeRawUnsafe(`TRUNCATE "AuditEntry"`)).rejects.toThrow(
      /append-only/,
    );
  });
});
