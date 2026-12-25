import { describe, expect, it } from "vitest";
import { deadlineState } from "@/legal/features/deadlines/state";
import { daysBetween, todayIso } from "@/legal/lib/dates";
import type { Deadline } from "@/legal/types/deadline";

const on = (dueDate: string, done = false) => ({ dueDate, done }) as Deadline;

describe("deadline state", () => {
  it.each([
    ["2030-06-14", "Overdue"],
    ["2030-06-15", "Due today"],
    ["2030-06-16", "Upcoming"],
    ["2030-07-15", "Upcoming"],
    ["2030-07-16", "Later"],
  ])("%s is %s", (due, state) => {
    expect(deadlineState(on(due), "2030-06-15")).toBe(state);
  });

  it("is Done whatever the date", () => {
    expect(deadlineState(on("2000-01-01", true), "2030-06-15")).toBe("Done");
  });

  it("counts whole days and formats the local date", () => {
    expect(daysBetween("2030-02-28", "2030-03-01")).toBe(1);
    expect(todayIso(new Date(2030, 0, 5, 1, 0))).toBe("2030-01-05");
  });
});
