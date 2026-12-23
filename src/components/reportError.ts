
import { apiUrl } from "@/lib/api";

let sent = 0;
/** Sends client-side errors to our own monitoring endpoint (viewable in Admin → Errors). */
export function reportError(error: unknown) {
  if (sent++ > 5) return; // avoid floods from loops
  const e = error instanceof Error ? error : new Error(String(error));
  try {
    fetch(apiUrl("/api/log-error"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      keepalive: true,
      body: JSON.stringify({ message: e.message.slice(0, 500), stack: e.stack?.slice(0, 3000), path: location.pathname }),
    }).catch(() => {});
  } catch {}
}

if (typeof window !== "undefined") {
  window.addEventListener("error", (ev) => reportError(ev.error || ev.message));
  window.addEventListener("unhandledrejection", (ev) => reportError(ev.reason));
}
