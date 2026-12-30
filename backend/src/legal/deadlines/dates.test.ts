import { describe, expect, it } from "vitest";
import { addDays, renewalReminderDate } from "./dates.js";

describe("deadline dates", () => {
  it("counts days across months and leap years", () => {
    expect(addDays("2027-12-31", 1)).toBe("2028-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2030-03-01", -1)).toBe("2030-02-28");
  });

  it("reminds 30 days before, or today if that has passed", () => {
    expect(renewalReminderDate("2030-07-31", "2030-06-01")).toBe("2030-07-01");
    expect(renewalReminderDate("2030-06-10", "2030-06-01")).toBe("2030-06-01");
    expect(renewalReminderDate("2030-05-01", "2030-06-01")).toBe("2030-06-01");
  });
});
