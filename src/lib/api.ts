/** The API on the VPS (VITE_API_URL, e.g. https://api.carsbyrajat.com). Empty in development: Vite forwards /api. */
export const API_BASE = ((import.meta.env.VITE_API_URL as string | undefined) || "").replace(/\/$/, "");
export const apiUrl = (path: string) => `${API_BASE}${path}`;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;
/** The API sends dates as ISO strings; turn them back into Date objects so page code can use them as before. */
export const reviveDates = (_key: string, v: unknown) => (typeof v === "string" && ISO_DATE.test(v) ? new Date(v) : v);

export async function readJson<T = unknown>(res: Response): Promise<T> {
  return JSON.parse(await res.text(), reviveDates) as T;
}

/** Ad links count the click on the API, which then sends the visitor on. */
export const adClickHref = (id: string) => apiUrl(`/api/ads/${encodeURIComponent(id)}/click`);
