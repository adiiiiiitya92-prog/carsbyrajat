/**
 * Small in-memory cache for public data (the API runs as one process on the VPS).
 * Same idea as Next.js unstable_cache: results are kept for `revalidate` seconds and dropped at once
 * when an admin change calls invalidate(tag).
 */
type Entry = { value: Promise<unknown>; expires: number; tags: string[] };
const entries = new Map<string, Entry>();
const MAX_ENTRIES = 5000;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function cached<F extends (...args: any[]) => Promise<unknown>>(fn: F, keyParts: string[], opts: { tags: string[]; revalidate: number }): F {
  const prefix = keyParts.join("|");
  return ((...args: Parameters<F>) => {
    const key = `${prefix}:${JSON.stringify(args)}`;
    const now = Date.now();
    const hit = entries.get(key);
    if (hit && hit.expires > now) return hit.value;
    const value = fn(...args);
    if (entries.size >= MAX_ENTRIES) {
      for (const [k, e] of entries) if (e.expires <= now) entries.delete(k);
      if (entries.size >= MAX_ENTRIES) entries.clear();
    }
    entries.set(key, { value, expires: now + opts.revalidate * 1000, tags: opts.tags });
    // A failed lookup must not stay cached.
    value.catch(() => entries.get(key)?.value === value && entries.delete(key));
    return value;
  }) as F;
}

export function invalidate(tag: string) {
  for (const [k, e] of entries) if (e.tags.includes(tag)) entries.delete(k);
}
