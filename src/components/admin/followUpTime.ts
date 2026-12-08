export const TZ = "Asia/Kolkata";

/** Value for <input type="datetime-local"> in the browser's local time. */
export function toLocalInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function at(daysAhead: number, hour: number) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, 0, 0, 0);
  return d;
}

export const QUICK = [
  { label: "Today 6 PM", get: () => at(0, 18) },
  { label: "Tomorrow 11 AM", get: () => at(1, 11) },
  { label: "In 3 days", get: () => at(3, 11) },
  { label: "Next week", get: () => at(7, 11) },
];

export const fmtDue = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
