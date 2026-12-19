import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { addDays } from "../src/legal/deadlines/dates.js";
import { Notifier } from "../src/legal/deadlines/notifier.js";
import { ReminderScheduler } from "../src/legal/deadlines/reminder-scheduler.js";
import { todayInSriLanka } from "../src/legal/common/dates.js";
import { startApi, type Api } from "./api.js";

// Needs the containers: docker compose up -d --wait
// Demo facts: biz-a registered 2026-01-10, biz-b 2025-12-01, biz-c not said.
let api: Api;
let reviewed: Api;
beforeAll(async () => {
  api = await startApi();
  reviewed = await startApi({ EVIDENCE_REVIEW: "on" });
});
afterAll(async () => {
  await api.app.close();
  await reviewed.app.close();
});

const owner = "dev-owner";
const A = "demo-biz-a";
const B = "demo-biz-b";
const path = (rest: string, businessId = A) =>
  `/businesses/${businessId}/${rest}`;
const today = todayInSriLanka();
const later = addDays(today, 200);

interface Deadline {
  id: string;
  type: string;
  title: string;
  dueDate: string;
  evidenceId: string | null;
  requirementId: string | null;
  citation: { label: string } | null;
  done: boolean;
}
interface Reminder {
  id: string;
  targetId: string;
  remindAt: string;
  status: string;
  createdBy: string;
}

const deadlines = async (businessId = A, on: Api = api, token = owner) =>
  (await on.call("get", path("deadlines", businessId), token).expect(200))
    .body as Deadline[];
const reminders = async (businessId = A) =>
  (await api.call("get", path("reminders", businessId), owner).expect(200))
    .body as Reminder[];

const own = {
  title: "Demo check",
  dueDate: later,
  requirementId: null,
  actionId: null,
};
const createOwn = async (changes: object = {}) =>
  (
    await api
      .call("post", path("deadlines"), owner)
      .send({ ...own, ...changes })
      .expect(201)
  ).body as Deadline;
const remind = (targetType: string, targetId: string, remindAt = today) =>
  api
    .call("post", path("reminders"), owner)
    .send({ targetType, targetId, remindAt });

// A published requirement with a date rule and one evidence rule.
async function duty(title: string) {
  const source = await api.draft(title);
  const found = await api.call(
    "get",
    `/curator/sources/${source.sourceId}`,
    api.curator,
  );
  const section = (
    found.body as { provisions: { id: string; kind: string }[] }
  ).provisions.find((p) => p.kind === "section")!;
  await api.requirement(source, {
    title,
    dateRule: {
      daysAfter: 365,
      anchorFact: "registeredOn",
      provisionId: section.id,
    },
    evidenceRules: [{ description: "Demo certificate", required: true }],
  });
  await api.publish(source.versionId);
  const list = await api.call("get", path("checklist"), owner).expect(200);
  return (
    list.body as {
      requirement: {
        id: string;
        title: string;
        evidenceRules: { id: string }[];
      };
    }[]
  ).find((e) => e.requirement.title === title)!.requirement;
}

const evidenceDetails = (ruleId: string, expiryDate: string | null) => ({
  ruleId,
  title: "Demo certificate",
  description: "",
  category: "Certificate",
  referenceNo: "",
  issueDate: "",
  expiryDate,
});

async function evidence(title: string, expiryDate: string) {
  const need = await duty(title);
  const rule = need.evidenceRules[0].id;
  const saved = await api
    .call("post", path("evidence"), owner)
    .field("requirementId", need.id)
    .field("details", JSON.stringify(evidenceDetails(rule, expiryDate)))
    .attach("file", Buffer.from("%PDF-1.7\nfictional"), "certificate.pdf")
    .expect(201);
  return { id: (saved.body as { id: string }).id, rule, need };
}

describe("statutory deadlines", () => {
  it("counts from the registration date and cannot be changed", async () => {
    const need = await duty("Yearly duty");
    const found = (await deadlines()).find((d) => d.requirementId === need.id)!;
    expect(found).toMatchObject({
      type: "statutory",
      title: "Yearly duty",
      dueDate: "2027-01-10",
      done: false,
    });
    expect(found.citation?.label).toContain("Yearly duty, s. 1");
    // Each business has its own date, and asking twice adds nothing.
    const others = await deadlines(B);
    expect(
      others.filter((d) => d.requirementId === need.id).map((d) => d.dueDate),
    ).toEqual(["2026-12-01"]);

    const one = path(`deadlines/${found.id}`);
    await api.call("put", one, owner).send(own).expect(409);
    await api
      .call("put", `${one}/done`, owner)
      .send({ done: true })
      .expect(409);
    await api.call("delete", one, owner).expect(409);

    const done = async () =>
      (await deadlines()).find((d) => d.id === found.id)!.done;
    await api.call("post", path(`checklist/${need.id}/confirm`), owner);
    expect(await done()).toBe(true);
    await api.call("post", path(`checklist/${need.id}/reopen`), owner);
    expect(await done()).toBe(false);
  });

  it("gives no date to a business with no registration date", async () => {
    await duty("Undated duty");
    const none = await deadlines("demo-biz-c", api, "dev-other-owner");
    expect(none.filter((d) => d.type === "statutory")).toEqual([]);
  });
});

describe("renewals", () => {
  it("follows the expiry date, with one automatic reminder", async () => {
    const saved = await evidence("Renewal duty", later);
    const find = async () =>
      (await deadlines()).filter((d) => d.evidenceId === saved.id);
    const [first, again] = await Promise.all([find(), find()]);
    expect(first).toMatchObject([
      { title: "Renew: Demo certificate", dueDate: later },
    ]);
    expect(again).toHaveLength(1);
    const auto = async () =>
      (await reminders()).filter((r) => r.targetId === first[0].id);
    expect(await auto()).toMatchObject([
      { remindAt: addDays(later, -30), createdBy: "system" },
    ]);

    const change = (expiry: string | null) =>
      api
        .call("patch", path(`evidence/${saved.id}`), owner)
        .send(evidenceDetails(saved.rule, expiry))
        .expect(200);
    await change(addDays(today, 10));
    expect((await find())[0].dueDate).toBe(addDays(today, 10));
    // Less than 30 days' notice: remind today, and only once.
    expect(await auto()).toMatchObject([{ remindAt: today }]);
    await api
      .call("delete", path(`deadlines/${first[0].id}`), owner)
      .expect(409);
    await change(null);
    expect(await find()).toEqual([]);
    expect(await auto()).toEqual([]);
  });

  it("waits for acceptance while review is on", async () => {
    const saved = await evidence("Unaccepted duty", later);
    const rows = await deadlines(A, reviewed);
    expect(rows.filter((d) => d.evidenceId === saved.id)).toEqual([]);
  });

  it("lets draft evidence be deleted with its renewal and links", async () => {
    const saved = await evidence("Deleted duty", later);
    const renewal = (await deadlines()).find((d) => d.evidenceId === saved.id)!;
    const action = await api
      .call("post", path("actions"), owner)
      .send({
        details: {
          title: "Demo follow up",
          description: "",
          priority: "Low",
          startDate: null,
          dueDate: null,
          requirementId: null,
          notes: "",
        },
        source: { origin: "gap", evidenceId: saved.id },
      })
      .expect(201);
    await api.call("delete", path(`evidence/${saved.id}`), owner).expect(204);
    expect((await deadlines()).map((d) => d.id)).not.toContain(renewal.id);
    const actions = await api.call("get", path("actions"), owner);
    expect(
      (actions.body as { id: string; evidenceId: string | null }[]).find(
        (a) => a.id === (action.body as { id: string }).id,
      )!.evidenceId,
    ).toBeNull();
  });
});

describe("your own deadlines and reminders", () => {
  it("adds, edits, ticks and deletes", async () => {
    const made = await createOwn();
    expect(made).toMatchObject({ type: "internal", citation: null });
    const one = path(`deadlines/${made.id}`);
    await api
      .call("put", one, owner)
      .send({ ...own, title: "New" })
      .expect(200);
    const ticked = await api
      .call("put", `${one}/done`, owner)
      .send({ done: true })
      .expect(200);
    expect(ticked.body).toMatchObject({ title: "New", done: true });
    await api.call("delete", one, owner).expect(204);
    await api.call("delete", one, owner).expect(404);
    await api
      .call("post", path("deadlines"), owner)
      .send({ ...own, dueDate: "" })
      .expect(400);
  });

  it("keeps businesses apart", async () => {
    const made = await createOwn();
    const note = (await remind("deadline", made.id).expect(201))
      .body as Reminder;
    const other = (rest: string) => path(rest, B);
    await api
      .call("put", other(`deadlines/${made.id}`), owner)
      .send(own)
      .expect(404);
    await api.call("delete", other(`deadlines/${made.id}`), owner).expect(404);
    await api
      .call("post", other("reminders"), owner)
      .send({ targetType: "deadline", targetId: made.id, remindAt: today })
      .expect(404);
    await api
      .call("post", other(`reminders/${note.id}/dismiss`), owner)
      .expect(404);
    await api.call("delete", other(`reminders/${note.id}`), owner).expect(404);
    expect((await reminders(B)).map((r) => r.id)).not.toContain(note.id);
    await api.call("get", path("deadlines"), "dev-other-owner").expect(403);
    await api.call("get", path("reminders"), api.reviewer).expect(403);
  });

  it("takes today or later, and drops reminders whose target went", async () => {
    const made = await createOwn();
    await remind("deadline", made.id, addDays(today, -1)).expect(400);
    const note = (await remind("deadline", made.id).expect(201))
      .body as Reminder;
    const read = await api
      .call("post", path(`reminders/${note.id}/dismiss`), owner)
      .expect(200);
    expect(read.body).toMatchObject({ status: "shown" });
    expect(read.body).not.toHaveProperty("firedAt");
    await api.call("delete", path(`deadlines/${made.id}`), owner).expect(204);
    expect((await reminders()).map((r) => r.id)).not.toContain(note.id);
  });

  it("hands a due reminder over once, and only when its day comes", async () => {
    const scheduler = api.app.get(ReminderScheduler);
    const notify = vi.spyOn(api.app.get(Notifier), "notify");
    const made = await createOwn();
    const note = (
      await remind("deadline", made.id, addDays(today, 2)).expect(201)
    ).body as Reminder;
    const sent = () => notify.mock.calls.filter(([r]) => r.id === note.id);

    await scheduler.run(today);
    expect(sent()).toHaveLength(0);

    // The first try fails, so it is tried again, and then never after that.
    let failed = false;
    notify.mockImplementation((reminder) => {
      if (reminder.id !== note.id || failed) return Promise.resolve();
      failed = true;
      return Promise.reject(new Error("Demo failure"));
    });
    for (const day of [2, 2, 3]) await scheduler.run(addDays(today, day));
    expect(sent()).toHaveLength(2);
    notify.mockRestore();
  });
});
