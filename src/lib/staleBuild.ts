/* After a new deploy, a tab (or the installed app) still running the old build asks for page files that no longer exist.
   The host answers with the HTML page instead, so the import fails and the page would show "Something went wrong".
   Then the newest build is loaded by reloading once (not again within a minute, so a real outage cannot loop). */

const KEY = "cbr_stale_reload";
let reloading = false;
/** True once a reload to the new build has started (errors after that are not worth reporting). */
export const isReloadingForNewBuild = () => reloading;

/** True for "this page's code could not be loaded" errors from any browser. */
export function isStaleBuildError(e: unknown): boolean {
  const m = e instanceof Error ? `${e.name} ${e.message}` : String(e ?? "");
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported|Failed to fetch dynamically|is not a valid JavaScript MIME type|ChunkLoadError|Unable to preload CSS/i.test(m);
}

/** Reloads to the newest build. Returns false when it already tried a moment ago. */
export function reloadForNewBuild(): boolean {
  try {
    const last = Number(sessionStorage.getItem(KEY) || 0);
    if (Date.now() - last < 60_000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // storage blocked: still reload once for this page view
  }
  reloading = true;
  location.reload();
  return true;
}

if (typeof window !== "undefined") {
  // Vite reports a failed preload of a page's files here.
  window.addEventListener("vite:preloadError", (event) => {
    if (reloadForNewBuild()) event.preventDefault();
  });
}
