// The greeting that fits the hour (0 to 23) on the user's clock.
export function greetingFor(hour: number) {
  if (hour < 12) return "Good morning";
  return hour < 17 ? "Good afternoon" : "Good evening";
}
