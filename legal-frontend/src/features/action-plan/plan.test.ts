import { describe, expect, it } from "vitest";
import { suggestions, urgency } from "@/features/action-plan/plan";
import { NotFoundError } from "@/services/errors";
import { createMockServices } from "@/services/mock";
import type { ActionDetails } from "@/types/action";

const TODAY = new Date("2030-06-15T00:00:00Z");
const today = "2030-06-15";
const [A, B] = ["demo-biz-a", "demo-biz-b"];
const fresh = () =>
  createMockServices(
    () => TODAY,
    () => true,
  );
const details: ActionDetails = {
  title: "Ring the office",
  description: "",
  priority: "Low",
  startDate: null,
  dueDate: null,
  requirementId: null,
  notes: "",
};
const load = async (services: ReturnType<typeof fresh>, id: string) => ({
  entries: await services.requirements.listChecklist(id),
  actions: await services.actions.listActions(id),
  evidence: await services.evidence.listEvidence(id),
  deadlines: await services.deadlines.listDeadlines(id),
});

describe("action plan", () => {
  it("adds, edits, completes and deletes an action", async () => {
    const { actions } = fresh();
    const made = await actions.createAction(A, details);
    expect(made).toMatchObject({ status: "To do", origin: "manual" });
    await actions.updateAction(A, made.id, { ...details, title: "Call" });
    const done = await actions.setActionStatus(A, made.id, "Completed");
    expect(done).toMatchObject({ title: "Call", completedAt: today });
    const again = await actions.setActionStatus(A, made.id, "To do");
    expect(again.completedAt).toBeNull();
    await actions.deleteAction(A, made.id);
    expect((await actions.listActions(A)).map((a) => a.id)).toEqual(["act-a1"]);
  });

  it("never completes a requirement", async () => {
    const services = fresh();
    await services.actions.setActionStatus(A, "act-a1", "Completed");
    const { item } = await services.requirements.getChecklistEntry(
      A,
      "req-premises",
    );
    expect(item.status).toBe("Evidence required");
  });

  it("keeps each business's actions apart", async () => {
    const { actions } = fresh();
    for (const call of [
      () => actions.updateAction(B, "act-a1", details),
      () => actions.setActionStatus(B, "act-a1", "Cancelled"),
      () => actions.deleteAction(B, "act-a1"),
      () =>
        actions.createAction("someone-else", {
          ...details,
          requirementId: "req-name",
        }),
    ]) {
      await expect(call()).rejects.toThrow(NotFoundError);
    }
  });

  it("refuses a blank title and a due date before the start", async () => {
    const { actions } = fresh();
    await expect(
      actions.createAction(A, { ...details, title: " " }),
    ).rejects.toThrow("title");
    await expect(
      actions.createAction(A, {
        ...details,
        startDate: "2030-07-02",
        dueDate: "2030-07-01",
      }),
    ).rejects.toThrow("before");
  });

  it("suggests only gaps with no action, and returned evidence", async () => {
    const services = fresh();
    const a = await load(services, A);
    const ids = suggestions(a.entries, a.actions, a.evidence, true).map(
      (s) => s.details.requirementId,
    );
    // Premises has an action; name and register are done; export does not apply.
    expect(ids.sort()).toEqual(["req-display", "req-return"]);

    await services.actions.deleteAction(B, "act-b1");
    const b = await load(services, B);
    const returned = suggestions(b.entries, b.actions, b.evidence, true).find(
      (s) => s.details.requirementId === "req-register",
    );
    expect(returned).toMatchObject({
      origin: "returned_evidence",
      evidenceId: "evd-b1",
    });
  });

  it("does not suggest again after the owner cancels", async () => {
    const services = fresh();
    await services.actions.setActionStatus(A, "act-a1", "Cancelled");
    const a = await load(services, A);
    const ids = suggestions(a.entries, a.actions, a.evidence, true).map(
      (s) => s.details.requirementId,
    );
    expect(ids).not.toContain("req-premises");
  });

  it("explains urgency, and only for open actions", async () => {
    const b = await load(fresh(), B);
    const [late] = b.actions;
    expect(urgency(late, b.deadlines, b.evidence, today)).toContain(
      "Overdue by 3 days.",
    );
    expect(
      urgency({ ...late, status: "Completed" }, b.deadlines, b.evidence, today),
    ).toEqual([]);
    const filing = { ...late, dueDate: null, requirementId: "req-return" };
    expect(urgency(filing, b.deadlines, b.evidence, today).join(" ")).toContain(
      "statutory deadline passed",
    );
  });
});
