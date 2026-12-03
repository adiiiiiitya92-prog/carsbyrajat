"use client";

import { animate, motion, useInView, useMotionValue, useSpring, useTransform } from "framer-motion";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { WhatsAppIcon } from "@/components/icons";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const round = (n: number, step: number) => Math.round(n / step) * step;

/** Smoothly tweening rupee figure. */
function Money({ value, className }: { value: number; className?: string }) {
  const spring = useSpring(value, { stiffness: 120, damping: 20 });
  const text = useTransform(spring, (v) => inr(v));
  useEffect(() => spring.set(value), [value, spring]);
  return <motion.span className={className}>{text}</motion.span>;
}

function Slider({
  label, value, min, max, step, onChange, display,
}: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; display: string }) {
  const id = useId();
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-ink-600">{label}</label>
        <span className="font-display text-base font-bold text-ink-900 tabular-nums">{display}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-valuetext={display}
        className="range mt-3 w-full"
        style={{ "--fill": `${pct}%` } as React.CSSProperties}
      />
    </div>
  );
}

export function EmiCalculator({ price, carTitle, whatsapp }: { price: number; carTitle: string; whatsapp: string }) {
  const step = price >= 1000000 ? 10000 : 5000;
  const minDown = round(price * 0.2, step);
  const maxDown = round(price * 0.9, step);
  const [down, setDown] = useState(minDown);
  const [years, setYears] = useState(5);
  const [rate, setRate] = useState(9.5);

  const loan = Math.max(0, price - down);
  const { emi, interest, total } = useMemo(() => {
    const n = years * 12;
    const r = rate / 12 / 100;
    const e = r === 0 ? loan / n : (loan * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    const t = e * n;
    return { emi: e, interest: t - loan, total: t };
  }, [loan, years, rate]);

  // Gauge: principal share vs interest share of total repayment
  const principalShare = total > 0 ? loan / total : 1;
  const gap = 0.006;
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -15% 0px" });
  const draw = useMotionValue(0);
  useEffect(() => {
    if (inView) animate(draw, 1, { duration: 1.2, ease: [0.22, 1, 0.36, 1] });
  }, [inView, draw]);
  const principalSpring = useSpring(principalShare, { stiffness: 90, damping: 18 });
  useEffect(() => principalSpring.set(principalShare), [principalShare, principalSpring]);
  const pLen = useTransform([principalSpring, draw] as const, ([p, d]: number[]) => Math.max(0, p * d - gap / 2));
  const iLen = useTransform([principalSpring, draw] as const, ([p, d]: number[]) => Math.max(0, (1 - p) * d - gap / 2));
  const iOffset = useTransform(principalSpring, (p) => -(p + gap / 2));
  const pDash = useTransform(pLen, (v) => `${v} 1`);
  const iDash = useTransform(iLen, (v) => `${v} 1`);

  const arc = "M 24 140 A 116 116 0 0 1 256 140";
  const waText = `Hi Cars By Rajat, I'm interested in the ${carTitle}. Loan ${inr(loan)} for ${years} years (EMI approx ${inr(emi)}/month). Please help with finance.`;

  return (
    <div ref={ref} className="overflow-hidden rounded-[28px] border border-ink-100 bg-white shadow-card">
      <div className="grid gap-10 p-6 sm:p-10 lg:grid-cols-2 lg:gap-14">
        {/* Controls */}
        <div>
          <h2 id="emi-h" className="font-display text-2xl font-bold text-ink-900">EMI calculator</h2>
          <div aria-hidden className="mt-3 flex gap-1.5">
            <span className="h-1 w-12 rounded-full bg-brand-500" />
            <span className="h-1 w-4 rounded-full bg-brand-500" />
          </div>

          <div className="mt-8 space-y-7">
            <Slider
              label="Loan amount (max 80%)"
              value={loan}
              min={price - maxDown}
              max={price - minDown}
              step={step}
              onChange={(v) => setDown(price - v)}
              display={inr(loan)}
            />
            <Slider label="Down payment (min 20%)" value={down} min={minDown} max={maxDown} step={step} onChange={setDown} display={inr(down)} />
            <Slider label="Loan tenure" value={years} min={1} max={7} step={1} onChange={setYears} display={`${years} ${years === 1 ? "year" : "years"}`} />
            <Slider label="Interest rate (p.a.)" value={rate} min={7} max={18} step={0.25} onChange={setRate} display={`${rate.toFixed(2)}%`} />
          </div>

          <div className="mt-8 rounded-2xl border border-brand-200 bg-brand-50 p-6">
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-700">Monthly EMI</p>
            <p className="mt-1 font-display text-4xl font-extrabold text-ink-900 tabular-nums" aria-live="polite">
              <Money value={emi} />
            </p>
          </div>
        </div>

        {/* Gauge + breakdown */}
        <div className="flex flex-col">
          <figure className="mx-auto w-full max-w-sm">
            <svg viewBox="0 0 280 156" className="w-full" role="img" aria-labelledby="emi-gauge-t">
              <title id="emi-gauge-t">{`Principal ${inr(loan)} and interest ${inr(interest)} of total ${inr(total)}`}</title>
              <path d={arc} pathLength={1} fill="none" stroke="#f1f0f5" strokeWidth={46} />
              <motion.path d={arc} pathLength={1} fill="none" stroke="var(--color-brand-200)" strokeWidth={46} style={{ strokeDasharray: pDash }} />
              <motion.path d={arc} pathLength={1} fill="none" stroke="var(--color-brand-500)" strokeWidth={46} style={{ strokeDasharray: iDash, strokeDashoffset: iOffset }} />
              <text x="140" y="118" textAnchor="middle" className="fill-ink-500" fontSize="11" fontWeight="600" letterSpacing="1.5">TOTAL PAYABLE</text>
              <text x="140" y="142" textAnchor="middle" className="fill-ink-900 font-display" fontSize="20" fontWeight="800">{inr(total)}</text>
            </svg>
          </figure>

          <div className="mt-6">
            <h3 className="font-display text-xl font-bold text-ink-900">Payment breakdown</h3>
            <dl className="mt-5 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <dt className="flex items-center gap-3 text-ink-600">
                  <span aria-hidden className="h-5 w-5 rounded-md bg-brand-200" /> Principal amount
                </dt>
                <dd className="font-display font-bold text-ink-900 tabular-nums"><Money value={loan} /></dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="flex items-center gap-3 text-ink-600">
                  <span aria-hidden className="h-5 w-5 rounded-md bg-brand-500" /> Total interest
                </dt>
                <dd className="font-display font-bold text-ink-900 tabular-nums"><Money value={interest} /></dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-ink-100 pt-4">
                <dt className="font-display text-lg font-bold text-ink-900">Total payment</dt>
                <dd className="font-display text-lg font-extrabold text-ink-900 tabular-nums"><Money value={total} /></dd>
              </div>
            </dl>
            <a
              href={`https://wa.me/${whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(waText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-dark mt-7 w-full !py-3.5"
            >
              <WhatsAppIcon size={18} /> Get finance help for this car
            </a>
            <p className="mt-3 text-xs text-ink-400">Figures are indicative. Final EMI depends on the lender, your profile and current rates.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
