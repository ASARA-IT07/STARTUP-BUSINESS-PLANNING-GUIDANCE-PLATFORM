import { isoDate } from "../common/dates.js";

// How long before a renewal the automatic reminder appears.
export const RENEWAL_NOTICE_DAYS = 30;

// "2026-12-20" plus a number of days.
export function addDays(date: string, days: number) {
  const moved = new Date(`${date}T00:00:00Z`);
  moved.setUTCDate(moved.getUTCDate() + days);
  return isoDate(moved);
}

// Never in the past: with less notice than that, remind today.
export function renewalReminderDate(dueDate: string, today: string) {
  const early = addDays(dueDate, -RENEWAL_NOTICE_DAYS);
  return early > today ? early : today;
}
