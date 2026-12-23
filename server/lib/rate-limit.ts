type Bucket = { count: number; reset: number };
type Result = { ok: boolean; retryAfter: number };
const store = new Map<string, Bucket>();

/** In-memory fixed window. The API is one process, so one map counts every request. */
export async function rateLimit(key: string, limit: number, windowMs: number): Promise<Result> {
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
