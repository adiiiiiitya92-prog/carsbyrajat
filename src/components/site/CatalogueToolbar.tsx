import { useEffect, useState, useTransition, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import type { CarFilters } from "@/lib/filters";
import { HOME_BUDGETS } from "@/lib/constants";
import { budgetLabel } from "@/lib/format";
import { CheckIcon, CloseIcon, SearchIcon } from "@/components/icons";
import { usePdfSelection } from "./PdfSelectionProvider";

type Key = Exclude<keyof CarFilters, "page">;

const SORTS = [
  { v: "", l: "Recommended" },
  { v: "price-asc", l: "Price: Low to High" },
  { v: "price-desc", l: "Price: High to Low" },
  { v: "year-desc", l: "Newest model year" },
  { v: "km-asc", l: "Lowest KM driven" },
];

/** Same filters with a change; always stays on the grid (a bare ?budget= would open the budget sliders). */
function buildHref(f: CarFilters, patch: Partial<Record<Key, string | undefined>>) {
  const next: Record<string, string | number | undefined> = { ...f, ...patch, view: undefined };
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(next)) if (v && k !== "page") p.set(k, String(v));
  if (p.has("budget")) p.set("view", "grid");
  return `/cars${p.size ? `?${p}` : ""}`;
}

function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end bg-ink-950/55 backdrop-blur-sm lg:hidden"
          onClick={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
            className="max-h-[85vh] w-full overflow-y-auto rounded-t-3xl bg-white px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3"
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-ink-200" />
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-ink-900">{title}</h2>
              <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full text-ink-500 hover:bg-ink-50">
                <CloseIcon size={20} />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Catalogue header: search box, budget chips side by side, and sort. */
export function CatalogueToolbar({ f, available }: { f: CarFilters; available: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [sortOpen, setSortOpen] = useState(false);
  const [q, setQ] = useState(f.q ?? "");
  const { selectionMode } = usePdfSelection();
  useEffect(() => setQ(f.q ?? ""), [f.q]);

  const go = (patch: Partial<Record<Key, string | undefined>>) =>
    start(() => router.push(buildHref(f, patch), { scroll: false }));

  const search = (e: FormEvent) => {
    e.preventDefault();
    go({ q: q.trim() || undefined });
  };

  const budgets: { v: string; l: string }[] = HOME_BUDGETS.map((b) => ({ v: b.value, l: b.label }));
  if (f.budget && !budgets.some((b) => b.v === f.budget)) budgets.push({ v: f.budget, l: budgetLabel(f.budget) });

  // Filters that came from other pages (a brand, a body type…): shown so they can be removed.
  const chips: { key: string; label: string; href: string }[] = [];
  if (f.brand) chips.push({ key: "brand", label: f.brand, href: buildHref(f, { brand: undefined, model: undefined }) });
  if (f.model) chips.push({ key: "model", label: f.model, href: buildHref(f, { model: undefined }) });
  if (f.body) chips.push({ key: "body", label: f.body, href: buildHref(f, { body: undefined }) });
  if (f.fuel) chips.push({ key: "fuel", label: f.fuel, href: buildHref(f, { fuel: undefined }) });
  if (f.transmission) chips.push({ key: "transmission", label: f.transmission, href: buildHref(f, { transmission: undefined }) });

  const sortValue = f.sort ?? "";
  const chip = (active: boolean) =>
    `inline-flex min-h-10 shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition active:scale-95 ${
      active ? "border-ink-900 bg-ink-900 text-white" : "border-ink-200 bg-white text-ink-700 hover:border-ink-400"
    }`;

  return (
    <>
      <div
        className={`sticky top-16 z-20 -mx-4 border-b border-ink-100 bg-white/95 px-4 py-3 backdrop-blur-md transition sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:px-0 lg:py-0 lg:backdrop-blur-none ${
          pending ? "opacity-70" : ""
        }`}
        aria-busy={pending}
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <form role="search" onSubmit={search} className="relative flex-1">
            <label htmlFor="cars-q" className="sr-only">Search cars</label>
            <SearchIcon size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              id="cars-q"
              type="search"
              enterKeyHint="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search brand or model"
              maxLength={60}
              className="h-12 w-full rounded-full border border-ink-200 bg-white pl-11 pr-24 text-[16px] text-ink-900 outline-none transition placeholder:text-ink-400 focus:border-ink-900"
            />
            {f.q && (
              <button type="button" onClick={() => { setQ(""); go({ q: undefined }); }} aria-label="Clear search" className="absolute right-[4.6rem] top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-ink-400 hover:text-ink-900">
                <CloseIcon size={16} />
              </button>
            )}
            <button type="submit" className="absolute right-1.5 top-1/2 h-9 -translate-y-1/2 rounded-full bg-ink-900 px-4 text-sm font-bold text-white">
              Search
            </button>
          </form>
          <label className="hidden items-center gap-2 text-sm text-ink-500 lg:flex">
            Sort
            <select value={sortValue} onChange={(e) => go({ sort: e.target.value || undefined })} className="h-12 rounded-full border border-ink-200 bg-white px-4 text-sm font-semibold text-ink-800">
              {SORTS.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
            </select>
          </label>
        </div>

        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-0.5 scrollbar-none sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:px-0" aria-label="Budget">
          <button type="button" onClick={() => go({ budget: undefined })} aria-pressed={!f.budget} className={chip(!f.budget)}>
            All budgets
          </button>
          {budgets.map((b) => (
            <button key={b.v} type="button" onClick={() => go({ budget: f.budget === b.v ? undefined : b.v })} aria-pressed={f.budget === b.v} className={chip(f.budget === b.v)}>
              {b.l}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <p className="font-display text-base font-extrabold text-ink-900 sm:text-lg" aria-live="polite">
            {available} {available === 1 ? "Car" : "Cars"} {f.q ? <>for “{f.q}”</> : "Available"}
          </p>
          {chips.map((c) => (
            <Link
              key={c.key}
              href={c.href}
              scroll={false}
              aria-label={`Remove filter ${c.label}`}
              className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border border-brand-300 bg-brand-50 pl-3 pr-2 text-xs font-bold text-ink-900 transition active:scale-95 hover:border-brand-500"
            >
              {c.label}
              <CloseIcon size={13} />
            </Link>
          ))}
          {(chips.length > 0 || f.q || f.budget) && (
            <Link href="/cars?view=grid" scroll={false} className="text-xs font-bold text-brand-600 underline underline-offset-2">
              Clear all
            </Link>
          )}
        </div>
      </div>

      {/* Mobile Sort button; lifts above the PDF share dock while cars are selected */}
      <div className={`fixed left-1/2 z-30 -translate-x-1/2 transition-[bottom] duration-300 lg:hidden ${selectionMode ? "bottom-[140px]" : "bottom-[76px]"}`}>
        <button type="button" onClick={() => setSortOpen(true)} className="flex min-h-11 items-center gap-2 rounded-full border border-ink-800 bg-ink-900 px-6 text-sm font-bold text-white shadow-lift">
          <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4" /></svg>
          Sort
        </button>
      </div>

      <Sheet open={sortOpen} onClose={() => setSortOpen(false)} title="Sort by">
        <ul className="divide-y divide-ink-100">
          {SORTS.map((s) => {
            const on = sortValue === s.v;
            return (
              <li key={s.v}>
                <button
                  type="button"
                  onClick={() => {
                    setSortOpen(false);
                    go({ sort: s.v || undefined });
                  }}
                  className={`flex min-h-12 w-full items-center justify-between text-left text-[15px] ${on ? "font-bold text-ink-900" : "text-ink-700"}`}
                >
                  {s.l}
                  {on && <CheckIcon size={18} className="text-brand-600" />}
                </button>
              </li>
            );
          })}
        </ul>
      </Sheet>
    </>
  );
}
