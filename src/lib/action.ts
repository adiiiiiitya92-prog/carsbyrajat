import { apiUrl, readJson } from "./api";
import { refreshData } from "./loader";

/* Calls an action on the API (POST /api/action/<name>), with the same arguments and result as the old Next.js server action. */

let navigate: ((to: string) => void) | null = null;
export const setActionNavigator = (fn: (to: string) => void) => (navigate = fn);

/** Actions that change nothing on screen. */
const READ_ONLY = new Set(["getUploadTickets", "submitEnquiry"]);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function action<F extends (...args: any[]) => Promise<any>>(name: string): F {
  return (async (...args: unknown[]) => {
    const body = new FormData();
    const encoded = args.map((a) => {
      if (!(a instanceof FormData)) return a;
      for (const [k, v] of a.entries()) if (typeof v === "string") body.append(k, v); // photos go to Cloudinary, never here
      return { $form: 1 };
    });
    body.set("$args", JSON.stringify(encoded));
    let res: Response;
    try {
      res = await fetch(apiUrl(`/api/action/${name}`), { method: "POST", body, credentials: "include" });
    } catch {
      throw new Error("Could not reach the server. Check your internet connection and try again.");
    }
    const out = await readJson<{ value?: unknown; redirect?: string; error?: string }>(res).catch(() => ({ error: `Server error (${res.status})` }) as { value?: unknown; redirect?: string; error?: string });
    if (out.redirect) {
      refreshData();
      navigate?.(out.redirect);
      return args[0] ?? null;
    }
    if (!res.ok) throw new Error(out.error || `Server error (${res.status})`);
    if (!READ_ONLY.has(name)) refreshData();
    return out.value;
  }) as F;
}

/**
 * For useActionState forms: a failed request (server error, no internet, expired session) shows as the form's
 * error message instead of throwing, which would replace the whole page with "Something went wrong".
 */
export function formAction<S, A extends unknown[]>(fn: (prev: S, ...args: A) => Promise<S>, toState: (message: string) => S) {
  return async (prev: S, ...args: A): Promise<S> => {
    try {
      return await fn(prev, ...args);
    } catch (e) {
      return toState(e instanceof Error && e.message ? e.message : "Could not save. Please try again.");
    }
  };
}

/** Error state for forms that use ActionResult. */
export const asError = (message: string) => ({ error: message });
