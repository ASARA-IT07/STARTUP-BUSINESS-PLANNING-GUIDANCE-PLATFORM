// "2026-12-19", as the frontend expects for date-only fields.
export const isoDate = (date: Date) => date.toISOString().slice(0, 10);

// Today where the businesses are, not where the server runs.
export const todayInSriLanka = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo" }).format(
    new Date(),
  );
