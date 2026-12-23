import { useEffect, useState, useSyncExternalStore } from "react";
import { useNavigate } from "react-router";
import type { LoaderData, LoaderName } from "@server/loaders";
import { apiUrl, readJson } from "./api";

/* Page data from GET /api/page/<name>. Kept in memory, so going back to a page shows it at once while it refreshes. */

const cache = new Map<string, unknown>();
let version = 0;
const listeners = new Set<() => void>();

/** After a change (an admin save): drop cached data and reload what is on screen, like Next.js router.refresh(). */
export function refreshData() {
  cache.clear();
  version++;
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export class NotFoundError extends Error {
  constructor() {
    super("Page not found");
  }
}

type Params = Record<string, string | undefined | null>;
type State = { key: string; data?: unknown; error?: Error };

export function useLoader<K extends LoaderName>(name: K, params: Params = {}): LoaderData<K> | undefined {
  const qs = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => typeof e[1] === "string" && e[1] !== "")).toString();
  const key = `${name}?${qs}`;
  const v = useSyncExternalStore(subscribe, () => version);
  const navigate = useNavigate();
  const [state, setState] = useState<State>(() => ({ key, data: cache.get(key) }));

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(apiUrl(`/api/page/${name}${qs ? `?${qs}` : ""}`), { credentials: "include", signal: ctrl.signal })
      .then(async (res) => {
        if (res.status === 401) return navigate("/admin/login", { replace: true });
        if (res.status === 403) return navigate("/admin?denied=1", { replace: true });
        if (res.status === 404) return setState({ key, error: new NotFoundError() });
        if (!res.ok) throw new Error(`Could not load this page (${res.status})`);
        const data = await readJson(res);
        cache.set(key, data);
        if (cache.size > 60) cache.delete(cache.keys().next().value!);
        setState({ key, data });
      })
      .catch((error: Error) => {
        if (error.name !== "AbortError") setState({ key, error });
      });
    return () => ctrl.abort();
  }, [key, v]); // eslint-disable-line react-hooks/exhaustive-deps

  if (state.key === key && state.error) throw state.error;
  // While new data loads, keep showing what is on screen (same as Next.js navigation).
  if (state.key !== key && cache.has(key)) return cache.get(key) as LoaderData<K>;
  return state.data as LoaderData<K> | undefined;
}
