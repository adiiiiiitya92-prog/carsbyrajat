const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** Start and end of "today" in India, as UTC instants, whatever the server's timezone. */
export function istDayBounds(now = new Date()) {
  const shifted = new Date(now.getTime() + IST_OFFSET_MS);
  shifted.setUTCHours(0, 0, 0, 0);
  const start = new Date(shifted.getTime() - IST_OFFSET_MS);
  return { start, end: new Date(start.getTime() + 24 * 60 * 60 * 1000) };
}
