import { describe, expect, it } from "vitest";
import { addMonths, monthDays, reminderDue } from "@/features/deadlines/rules";
import { NotFoundError } from "@/services/errors";
import { createMockServices } from "@/services/mock";

const TODAY = new Date("2030-06-15T00:00:00Z");
const today = "2030-06-15";
const [A, B] = ["demo-biz-a", "demo-biz-b"];
const fresh = (review = false) =>
  createMockServices(
    () => TODAY,
    () => review,
  );
const details = {
  ruleId: "ev-premises",
  title: "Check the sign",
  dueDate: "2030-07-01",
  requirementId: null,
  actionId: null,
};
const STATUTORY = "ddl-item-a2";

describe("deadlines", () => {
  it("never lets a statutory deadline be changed", async () => {
    const { deadlines } = fresh();
    for (const call of [
      () => deadlines.updateDeadline(A, STATUTORY, details),
      () => deadlines.setDeadlineDone(A, STATUTORY, true),
      () => deadlines.deleteDeadline(A, STATUTORY),
    ]) {
      await expect(call()).rejects.toThrow("Statutory");
    }
  });

  it("marks a statutory deadline done only while completed", async () => {
    const services = fresh();
    const done = async () =>
      (await services.deadlines.listDeadlines(A)).find(
        (d) => d.id === STATUTORY,
      )?.done;
    expect(await done()).toBe(false);
    await services.requirements.confirmRequirement(A, "req-return");
    expect(await done()).toBe(true);
    await services.requirements.reopenRequirement(A, "req-return");
    expect(await done()).toBe(false);
  });

  it("adds, edits, finishes and deletes the owner's own", async () => {
    const { deadlines } = fresh();
    const made = await deadlines.createDeadline(A, details);
    expect(made).toMatchObject({ type: "internal", citation: null });
    await deadlines.updateDeadline(A, made.id, { ...details, title: "New" });
    const done = await deadlines.setDeadlineDone(A, made.id, true);
    expect(done).toMatchObject({ title: "New", done: true });
    await deadlines.deleteDeadline(A, made.id);
    expect(
      (await deadlines.listDeadlines(A)).some((d) => d.id === made.id),
    ).toBe(false);
    await expect(
      deadlines.createDeadline(A, { ...details, dueDate: "" }),
    ).rejects.toThrow("date");
  });

  it("turns evidence expiry dates into renewals", async () => {
    const renewals = async (review: boolean) => {
      const services = fresh(review);
      await services.evidence.updateEvidence(B, "evd-b1", {
        ruleId: "ev-register",
        title: "Letter",
        description: "",
        category: "Letter",
        referenceNo: "",
        issueDate: "",
        expiryDate: "2030-09-01",
      });
      return (await services.deadlines.listDeadlines(B)).filter(
        (d) => d.evidenceId,
      );
    };
    // Review off: any expiry counts. Review on: only accepted evidence.
    expect(await renewals(false)).toMatchObject([
      { id: "ddl-exp-evd-b1", dueDate: "2030-09-01" },
    ]);
    expect(await renewals(true)).toEqual([]);
    const accepted = await fresh(true).deadlines.listDeadlines(A);
    expect(accepted.some((d) => d.evidenceId === "evd-a1")).toBe(true);
  });

  it("shows the sample renewal whether review is on or off", async () => {
    for (const review of [false, true]) {
      const rows = await fresh(review).deadlines.listDeadlines(A);
      expect(rows.some((d) => d.evidenceId === "evd-a1")).toBe(true);
    }
  });

  it("keeps each business's deadlines and reminders apart", async () => {
    const { deadlines } = fresh();
    const remind = { targetId: "ddl-a-int", remindAt: today };
    for (const call of [
      () => deadlines.updateDeadline(B, "ddl-a-int", details),
      () => deadlines.deleteDeadline(B, "ddl-a-int"),
      () => deadlines.createReminder(B, { ...remind, targetType: "deadline" }),
      () => deadlines.dismissReminder(B, `rem-${A}`),
      () => deadlines.deleteReminder(B, `rem-${A}`),
      () => deadlines.createDeadline(B, { ...details, actionId: "act-a1" }),
    ]) {
      await expect(call()).rejects.toThrow(NotFoundError);
    }
  });

  it("shows a reminder only once its date arrives", async () => {
    const { deadlines } = fresh();
    const target = { targetType: "action", targetId: "act-a1" } as const;
    await expect(
      deadlines.createReminder(A, { ...target, remindAt: "2030-06-14" }),
    ).rejects.toThrow("later");
    const later = await deadlines.createReminder(A, {
      ...target,
      remindAt: "2030-06-16",
    });
    expect(reminderDue.now(later, today)).toBe(false);
    expect(reminderDue.now(later, "2030-06-16")).toBe(true);
    const read = await deadlines.dismissReminder(A, later.id);
    expect(reminderDue.now(read, "2030-06-16")).toBe(false);
  });

  it("drops reminders whose target was deleted", async () => {
    const services = fresh();
    const made = await services.deadlines.createReminder(A, {
      targetType: "action",
      targetId: "act-a1",
      remindAt: today,
    });
    await services.actions.deleteAction(A, "act-a1");
    const left = await services.deadlines.listReminders(A);
    expect(left.map((r) => r.id)).not.toContain(made.id);
  });

  it("lays out a month from Monday", () => {
    const june = monthDays("2030-06");
    // 1 June 2030 is a Saturday.
    expect(june.indexOf("2030-06-01")).toBe(5);
    expect(june.at(-1)).toBe("2030-06-30");
    expect(monthDays("2028-02").at(-1)).toBe("2028-02-29");
    expect(addMonths("2030-12", 1)).toBe("2031-01");
    expect(addMonths("2030-01", -1)).toBe("2029-12");
  });
});
