import Link from "next/link";
import { Reveal } from "@/components/motion";

export function PageHero({ eyebrow, title, intro, crumb }: { eyebrow: string; title: string; intro?: string; crumb: string }) {
  return (
    <section className="grain relative overflow-hidden bg-[#07080b] text-white">
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-40 h-[28rem] w-[28rem] rounded-full bg-brand-500/25 blur-[110px]" />
      <div aria-hidden className="pointer-events-none absolute -bottom-48 left-0 h-80 w-[36rem] rounded-full bg-brand-700/20 blur-[110px]" />
      {/* mountain motif from the brand artwork */}
      <svg aria-hidden viewBox="0 0 1440 220" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-28 w-full text-white/[0.035] sm:h-40">
        <path fill="currentColor" d="M0 220 L180 120 L300 170 L520 40 L700 150 L860 90 L1040 160 L1240 60 L1440 140 L1440 220 Z" />
      </svg>
      <div className="container-x relative py-16 sm:py-24">
        <nav aria-label="Breadcrumb" className="text-sm text-ink-400">
          <Link href="/" className="transition hover:text-white">Home</Link> <span aria-hidden className="mx-1 text-ink-600">/</span> <span className="text-white">{crumb}</span>
        </nav>
        <Reveal>
          <p className="eyebrow mt-8 !text-brand-400 before:!bg-brand-400">{eyebrow}</p>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">{title}</h1>
          {intro && <p className="mt-5 max-w-2xl text-lg text-ink-300">{intro}</p>}
        </Reveal>
      </div>
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-brand-500/60 to-transparent" />
    </section>
  );
}
