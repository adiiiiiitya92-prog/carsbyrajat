import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-ink-900 px-6 text-center text-white">
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/3 h-96 w-96 -translate-x-1/2 rounded-full bg-brand-400/20 blur-3xl" />
      <div className="relative">
        <Link href="/" aria-label="Cars By Rajat — Home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/emblem.webp" alt="Cars By Rajat" width={140} height={76} className="mx-auto h-16 w-auto" />
        </Link>
        <p className="mt-8 font-display text-7xl font-extrabold text-brand-gradient sm:text-9xl">404</p>
        <h1 className="mt-4 font-display text-2xl font-bold sm:text-3xl">Looks like this road doesn&apos;t exist.</h1>
        <p className="mx-auto mt-3 max-w-md text-ink-300">The page you&apos;re looking for may have moved, or the car has been sold.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn-brand">Go home</Link>
          <Link href="/cars" className="btn-ghost-light">Browse cars</Link>
        </div>
      </div>
    </main>
  );
}
