import "server-only";
import { apiPost } from "./remoteDb";

type Bucket = { count: number; reset: number };
type Result = { ok: boolean; retryAfter: number };
const g = globalThis as unknown as { rlStore?: Map<string, Bucket> };
const store = (g.rlStore ??= new Map<string, Bucket>());

function local(key: string, limit: number, windowMs: number): Result {
  const now = Date.now();
  const b = store.get(key);
  if (!b || b.reset < now) {
    store.set(key, { count: 1, reset: now + windowMs });
    if (store.size > 50000) for (const [k, v] of store) if (v.reset < now) store.delete(k);
    return { ok: true, retryAfter: 0 };
  }
  b.count++;
  return { ok: b.count <= limit, retryAfter: Math.ceil((b.reset - now) / 1000) };
}

/** Vercel runs many short-lived copies of the site, so in production the count is kept on the VPS API.
 *  If the API cannot be reached the request is allowed: a limiter must not take the site down. */
export async function rateLimit(key: string, limit: number, windowMs: number): Promise<Result> {
  if (!process.env.API_URL) return local(key, limit, windowMs);
  try {
    return await apiPost<Result>("/rate-limit", { key, limit, windowMs });
  } catch (err) {
    console.error("rate limit check failed", err);
    return { ok: true, retryAfter: 0 };
  }
}
