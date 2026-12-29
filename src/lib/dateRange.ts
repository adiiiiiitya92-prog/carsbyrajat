/* Date filter for admin lists ("Today", "Last 7 days", or From–To), worked out in India time. Shared by the API and the pages. */
import { istDayBounds } from "./followups";

export const DATE_PRESETS = [
  { v: "today", l: "Today" },
  { v: "yesterday", l: "Yesterday" },
  { v: "7d", l: "Last 7 days" },
  { v: "30d", l: "Last 30 days" },
  { v: "month", l: "This month" },
] as const;
export type DatePreset = (typeof DATE_PRESETS)[number]["v"];

const DAY = 24 * 60 * 60 * 1000;
const IST = 5.5 * 60 * 60 * 1000;
const isDay = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
/** "YYYY-MM-DD" (an India calendar day) → the UTC instant it starts. */
const dayStart = (s: string) => new Date(Date.parse(`${s}T00:00:00Z`) - IST);

/** The chosen filter, cleaned: a preset, or a From / To day (either may be left out). */
export function readDateFilter(sp: Record<string, string | undefined>) {
  const date = DATE_PRESETS.some((p) => p.v === sp.date) ? (sp.date as DatePreset) : undefined;
  const from = !date && isDay(sp.from) ? sp.from : undefined;
  const to = !date && isDay(sp.to) ? sp.to : undefined;
  return { date, from, to };
}

/** createdAt range for the filter: { gte, lt }, or null for all dates. */
export function dateRange(f: ReturnType<typeof readDateFilter>, now = new Date()): { gte?: Date; lt?: Date } | null {
  const { start, end } = istDayBounds(now);
  switch (f.date) {
    case "today":
      return { gte: start, lt: end };
    case "yesterday":
      return { gte: new Date(start.getTime() - DAY), lt: start };
    case "7d":
      return { gte: new Date(start.getTime() - 6 * DAY), lt: end };
    case "30d":
      return { gte: new Date(start.getTime() - 29 * DAY), lt: end };
    case "month": {
      const ist = new Date(now.getTime() + IST);
      return { gte: dayStart(`${ist.toISOString().slice(0, 7)}-01`), lt: end };
    }
  }
  if (!f.from && !f.to) return null;
  let a = f.from, b = f.to;
  if (a && b && a > b) [a, b] = [b, a];
  return { ...(a ? { gte: dayStart(a) } : {}), ...(b ? { lt: new Date(dayStart(b).getTime() + DAY) } : {}) };
}

/** "12 Dec – 20 Dec" style label for a From / To choice. */
export function rangeLabel(from?: string, to?: string) {
  const fmt = (s: string) => new Date(`${s}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
  if (from && to) return from === to ? fmt(from) : `${fmt(from)} – ${fmt(to)}`;
  if (from) return `From ${fmt(from)}`;
  if (to) return `Until ${fmt(to)}`;
  return "";
}
