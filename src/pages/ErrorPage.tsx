import Link from "next/link";
import { useEffect } from "react";
import { reportError } from "@/components/reportError";

export default function ErrorPage({ error }: { error: Error & { digest?: string }; reset?: () => void }) {
  useEffect(() => reportError(error), [error]);
  const inAdmin = typeof location !== "undefined" && location.pathname.startsWith("/admin");
  return (
    <main className="flex min-h-[70dvh] items-center justify-center px-6 text-center">
      <div>
        <h1 className="font-display text-3xl font-bold text-ink-900">Something went wrong</h1>
        <p className="mt-3 text-ink-600">We&apos;ve been notified. Please try again.</p>
        <div className="mt-6 flex justify-center gap-3">
          {/* A full reload fetches the page's data again (a plain re-render would show the same error). */}
          <button type="button" onClick={() => location.reload()} className="btn-dark">Try again</button>
          <Link href={inAdmin ? "/admin" : "/"} className="btn-outline">{inAdmin ? "Admin home" : "Go home"}</Link>
        </div>
        {error?.message && <p className="mx-auto mt-6 max-w-md break-words text-xs text-ink-400">Details: {error.message.slice(0, 200)}</p>}
      </div>
    </main>
  );
}
