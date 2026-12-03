"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, SearchIcon, SwapIcon } from "@/components/icons";
import { BODY_TYPES, BUDGETS } from "@/lib/constants";

const POPULAR = [
  { label: "Under ₹10 Lakh", href: "/cars?budget=0-1000000" },
  { label: "SUVs", href: "/cars?body=SUV" },
  { label: "Luxury", href: "/cars?body=Luxury" },
  { label: "Automatics", href: "/cars?transmission=Automatic" },
];

function Field({
  id,
  label,
  value,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="group relative rounded-2xl bg-ink-50 px-4 pb-2.5 pt-2 transition hover:bg-ink-100/70 focus-within:bg-white focus-within:ring-2 focus-within:ring-brand-500">
      <label htmlFor={id} className="block text-[10px] font-bold uppercase tracking-[0.18em] text-ink-400 group-focus-within:text-brand-600">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-0.5 w-full cursor-pointer appearance-none bg-transparent pr-6 text-[15px] font-bold text-ink-900 outline-none"
      >
        {children}
      </select>
      <svg aria-hidden viewBox="0 0 20 20" fill="currentColor" className="pointer-events-none absolute bottom-3.5 right-3.5 h-4 w-4 text-ink-400">
        <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" />
      </svg>
    </div>
  );
}

export function HeroSearchWidget({ brands }: { brands: string[] }) {
  const router = useRouter();
  const [tab, setTab] = useState<"browse" | "sell">("browse");

  const [brand, setBrand] = useState("");
  const [budget, setBudget] = useState("");
  const [bodyType, setBodyType] = useState("");

  const [sellBrand, setSellBrand] = useState("");
  const [sellYear, setSellYear] = useState("2020");

  const go = (path: string, entries: [string, string][]) => {
    const params = new URLSearchParams(entries.filter(([, v]) => v));
    const qs = params.toString();
    router.push(`${path}${qs ? `?${qs}` : ""}`);
  };

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 15 }, (_, i) => String(currentYear - i));

  const tabs = [
    { id: "browse" as const, label: "Buy a car" },
    { id: "sell" as const, label: "Sell your car" },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, delay: 1.2, ease: [0.16, 1, 0.3, 1] }}
      className="w-full rounded-[28px] border border-white bg-white/85 p-3 shadow-[0_40px_90px_-35px_rgba(11,13,18,0.4)] ring-1 ring-ink-900/5 backdrop-blur-xl sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div role="tablist" aria-label="Buy or sell" className="relative inline-flex rounded-full bg-ink-50 p-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`relative rounded-full px-4 py-2 text-sm font-bold transition-colors sm:px-5 ${
                tab === t.id ? "text-white" : "text-ink-500 hover:text-ink-900"
              }`}
            >
              {tab === t.id && (
                <motion.span
                  layoutId="heroTabBg"
                  className="absolute inset-0 rounded-full bg-ink-900 shadow-[0_6px_16px_-6px_rgba(11,13,18,0.6)]"
                  transition={{ type: "spring", stiffness: 450, damping: 35 }}
                />
              )}
              <span className="relative">{t.label}</span>
            </button>
          ))}
        </div>
        <p className="hidden items-center gap-2 text-xs font-semibold text-ink-500 sm:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 pulse-dot" />
          {tab === "browse" ? "Every car 140-point inspected" : "Free doorstep inspection in Nagpur"}
        </p>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {tab === "browse" ? (
          <motion.form
            key="browse"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            onSubmit={(e) => {
              e.preventDefault();
              go("/cars", [["brand", brand], ["budget", budget], ["body", bodyType]]);
            }}
            className="mt-3 grid gap-2 sm:grid-cols-3 lg:grid-cols-[1fr_1fr_1fr_auto]"
          >
            <Field id="hw-brand" label="Brand" value={brand} onChange={setBrand}>
              <option value="">All brands</option>
              {brands.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </Field>
            <Field id="hw-budget" label="Budget" value={budget} onChange={setBudget}>
              <option value="">Any budget</option>
              {BUDGETS.map((b) => (
                <option key={b.value} value={b.value}>{b.label}</option>
              ))}
            </Field>
            <Field id="hw-body" label="Body type" value={bodyType} onChange={setBodyType}>
              <option value="">All types</option>
              {BODY_TYPES.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </Field>
            <motion.button
              type="submit"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              className="btn-shimmer flex items-center justify-center gap-2 rounded-2xl bg-brand-gradient px-7 py-4 text-base font-extrabold text-ink-900 shadow-[0_12px_30px_-10px_rgba(249,138,12,0.7)] sm:col-span-3 lg:col-span-1"
            >
              <SearchIcon size={18} /> Search
            </motion.button>
          </motion.form>
        ) : (
          <motion.form
            key="sell"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            onSubmit={(e) => {
              e.preventDefault();
              go("/sell-your-car", [["brand", sellBrand], ["year", sellYear]]);
            }}
            className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]"
          >
            <Field id="sell-brand" label="Your car's brand" value={sellBrand} onChange={setSellBrand}>
              <option value="">Select brand</option>
              {brands.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </Field>
            <Field id="sell-year" label="Registration year" value={sellYear} onChange={setSellYear}>
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </Field>
            <motion.button
              type="submit"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              className="btn-shimmer flex items-center justify-center gap-2 rounded-2xl bg-brand-gradient px-7 py-4 text-base font-extrabold text-ink-900 shadow-[0_12px_30px_-10px_rgba(249,138,12,0.7)] sm:col-span-2 lg:col-span-1"
            >
              <SwapIcon size={18} /> Get best price
            </motion.button>
          </motion.form>
        )}
      </AnimatePresence>

      <div className="mt-3 flex flex-wrap items-center gap-2 px-1 pb-0.5">
        <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-400">Popular</span>
        {POPULAR.map((p) => (
          <Link
            key={p.href}
            href={p.href}
            className="rounded-full border border-ink-100 bg-white px-3 py-1.5 text-xs font-semibold text-ink-600 transition hover:-translate-y-0.5 hover:border-brand-300 hover:text-ink-900"
          >
            {p.label}
          </Link>
        ))}
        <Link
          href={tab === "browse" ? "/cars" : "/sell-your-car"}
          className="group ml-auto hidden items-center gap-1 text-xs font-bold text-ink-500 transition hover:text-ink-900 sm:inline-flex"
        >
          {tab === "browse" ? "Advanced search" : "Sell your car page"}
          <ArrowRight size={13} className="transition group-hover:translate-x-1" />
        </Link>
      </div>
    </motion.div>
  );
}
