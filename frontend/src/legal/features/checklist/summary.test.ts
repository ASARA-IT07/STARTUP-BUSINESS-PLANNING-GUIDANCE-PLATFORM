import { describe, expect, it } from "vitest";
import {
  ALL,
  filterEntries,
  groupEntries,
  progress,
} from "@/legal/features/checklist/summary";
import { createMockServices } from "@/legal/services/mock";

const services = createMockServices(() => new Date("2030-06-15"));
const load = (businessId: string) =>
  services.requirements.listChecklist(businessId);
const none = { query: "", category: ALL, status: ALL };

describe("progress", () => {
  it("leaves out unknown and not applicable items", async () => {
    expect(progress(await load("demo-biz-a"))).toMatchObject({
      done: 2,
      applicable: 5,
    });
    expect(progress(await load("demo-biz-b"))).toMatchObject({
      done: 0,
      applicable: 4,
    });
  });

  it("is zero, not an error, with no requirements", () => {
    expect(progress([])).toMatchObject({ applicable: 0, percent: 0 });
  });
});

describe("filters and grouping", () => {
  it("searches title, category and explanation, ignoring case", async () => {
    const found = filterEntries(await load("demo-biz-a"), {
      ...none,
      query: "  PREMISES ",
    });
    expect(found.map((e) => e.requirement.id)).toEqual(["req-premises"]);
  });

  it("combines category and status", async () => {
    const found = filterEntries(await load("demo-biz-a"), {
      ...none,
      category: "Registration",
      status: "Completed",
    });
    expect(found).toHaveLength(2);
  });

  it("never matches an unknown item by status", async () => {
    const found = filterEntries(await load("demo-biz-b"), {
      ...none,
      status: "Not started",
    });
    expect(found.every((e) => e.item.applicability === "applies")).toBe(true);
  });

  it("separates unknown items and orders registration steps", async () => {
    const { unknown, groups } = groupEntries(await load("demo-biz-b"));
    expect(unknown.map((e) => e.requirement.id)).toEqual(["req-premises"]);
    const steps = groups.find((g) => g.category === "Registration")!.entries;
    expect(steps.map((e) => e.requirement.stepOrder)).toEqual([1, 2, 3]);
  });
});
