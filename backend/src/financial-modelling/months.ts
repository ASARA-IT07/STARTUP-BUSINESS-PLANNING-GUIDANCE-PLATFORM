// Months are written like "2027-01" everywhere except in the database, which
// keeps the first day of the month.

const SRI_LANKA = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Colombo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The month a moment falls in, in Sri Lanka. */
export const monthOf = (moment: Date) => SRI_LANKA.format(moment).slice(0, 7);

export function addMonths(month: string, count: number): string {
  const [year, number] = month.split("-").map(Number);
  return fromDate(new Date(Date.UTC(year, number - 1 + count, 1)));
}

export const toDate = (month: string) => new Date(`${month}-01T00:00:00Z`);

export const fromDate = (date: Date) => date.toISOString().slice(0, 7);
