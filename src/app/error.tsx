"use client";

import Link from "next/link";
import { useEffect } from "react";
import { reportError } from "@/components/reportError";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportError(error), [error]);
  return (
    <main className="flex min-h-[70dvh] items-center justify-center px-6 text-center">
      <div>
        <h1 className="font-display text-3xl font-bold text-ink-900">Something went wrong</h1>
        <p className="mt-3 text-ink-600">We&apos;ve been notified. Please try again.</p>
        <div className="mt-6 flex justify-center gap-3">
          <button type="button" onClick={reset} className="btn-dark">Try again</button>
          <Link href="/" className="btn-outline">Go home</Link>
        </div>
      </div>
    </main>
  );
}
