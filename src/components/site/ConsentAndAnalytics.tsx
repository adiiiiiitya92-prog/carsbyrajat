"use client";

import Link from "next/link";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import "@/components/reportError";

const KEY = "cbr_consent_v1";
type Consent = "all" | "essential" | null;

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

export function ConsentAndAnalytics({ gaId }: { gaId?: string }) {
  const [consent, setConsent] = useState<Consent>(null);
  const [ready, setReady] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    try {
      setConsent((localStorage.getItem(KEY) as Consent) || null);
    } catch {}
    setReady(true);
  }, []);

  // SPA page views
  useEffect(() => {
    if (consent === "all" && gaId && window.gtag) window.gtag("event", "page_view", { page_path: pathname });
  }, [pathname, consent, gaId]);

  const choose = (c: Exclude<Consent, null>) => {
    try {
      localStorage.setItem(KEY, c);
    } catch {}
    setConsent(c);
  };

  return (
    <>
      {consent === "all" && gaId && /^G-[A-Z0-9]+$/.test(gaId) && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} strategy="afterInteractive" />
          <Script id="ga-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());gtag('config','${gaId}',{anonymize_ip:true});`}
          </Script>
        </>
      )}
      {ready && consent === null && (
        <div
          role="dialog"
          aria-live="polite"
          aria-label="Cookie consent"
          className="fixed inset-x-3 bottom-20 z-50 mx-auto max-w-lg rounded-2xl border border-ink-100 bg-white p-5 shadow-lift sm:bottom-6 lg:left-6 lg:right-auto lg:mx-0"
        >
          <p className="text-sm text-ink-600">
            We use essential cookies to run this site and, with your permission, analytics cookies to understand how visitors use it.
            See our <Link href="/privacy-policy" className="font-semibold text-ink-900 underline">Privacy Policy</Link>.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => choose("all")} className="btn-dark !py-2.5">Accept all</button>
            <button type="button" onClick={() => choose("essential")} className="btn-outline !py-2.5">Essential only</button>
          </div>
        </div>
      )}
    </>
  );
}

/** Fire a GA event if analytics is enabled. */
export function track(event: string, params?: Record<string, unknown>) {
  if (typeof window !== "undefined" && window.gtag) window.gtag("event", event, params);
}
