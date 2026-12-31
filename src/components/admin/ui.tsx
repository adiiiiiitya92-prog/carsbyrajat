import Link from "next/link";

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

const STATUS_STYLES: Record<string, string> = {
  AVAILABLE: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  BOOKED: "bg-amber-50 text-amber-800 ring-amber-200",
  SOLD: "bg-ink-100 text-ink-700 ring-ink-200",
  HIDDEN: "bg-red-50 text-red-700 ring-red-200",
  NEW: "bg-blue-50 text-blue-700 ring-blue-200",
  CONTACTED: "bg-amber-50 text-amber-800 ring-amber-200",
  VISIT: "bg-violet-50 text-violet-700 ring-violet-200",
  CLOSED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  LOST: "bg-ink-100 text-ink-600 ring-ink-200",
  BUY: "bg-ink-900 text-white ring-ink-900",
  SELL: "bg-brand-200 text-ink-900 ring-brand-300",
  CONTACT: "bg-ink-100 text-ink-700 ring-ink-200",
  SHARE: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};
const LABELS: Record<string, string> = { VISIT: "Visit booked", CLOSED: "Won / Closed", BUY: "Buy", SELL: "Sell", CONTACT: "Contact", SHARE: "Shared on WhatsApp" };

export function Pill({ value }: { value: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${STATUS_STYLES[value] || "bg-ink-100 text-ink-700 ring-ink-200"}`}>
      {LABELS[value] || value.charAt(0) + value.slice(1).toLowerCase()}
    </span>
  );
}

export function Panel({ title, action, children, className = "" }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-ink-100 bg-white shadow-card ${className}`}>
      {title && (
        <div className="flex items-center justify-between gap-4 border-b border-ink-100 px-5 py-4">
          <h2 className="font-display text-base font-semibold text-ink-900">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function EmptyState({ title, text, href, cta }: { title: string; text: string; href?: string; cta?: string }) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="font-semibold text-ink-900">{title}</p>
      <p className="mt-1 text-sm text-ink-500">{text}</p>
      {href && cta && <Link href={href} className="btn-dark mt-5">{cta}</Link>}
    </div>
  );
}
