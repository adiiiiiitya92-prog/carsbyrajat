"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { emi, formatKm, formatPrice, imageUrl, ownerLabel } from "@/lib/format";
import { ArrowLeft, ArrowRight, CalendarIcon, FuelIcon, GaugeIcon, GearIcon, UserIcon } from "@/components/icons";

export type HeroSlide = {
  slug: string;
  title: string;
  brand: string;
  year: number;
  price: number;
  kmDriven: number;
  fuel: string;
  transmission: string;
  owners: number;
  booked: boolean;
  image: { file: string; width: number; height: number };
};

const EASE = [0.16, 1, 0.3, 1] as const;
const INTERVAL = 5000;
const STUDIO = "#f6f6f6";

export function CarsHeroSlider({ slides, total }: { slides: HeroSlide[]; total: number }) {
  const [[index, dir], setState] = useState<[number, number]>([0, 1]);
  const [paused, setPaused] = useState(false);
  const reduce = useReducedMotion();
  const n = slides.length;
  const car = slides[index];

  const go = useCallback((d: number) => setState(([i]) => [(i + d + n) % n, d]), [n]);
  const jump = (i: number) => setState(([cur]) => [i, i > cur ? 1 : -1]);

  useEffect(() => {
    if (paused || reduce || n < 2) return;
    const t = setTimeout(() => go(1), INTERVAL);
    return () => clearTimeout(t);
  }, [index, paused, reduce, n, go]);

  const specs = [
    { icon: CalendarIcon, v: String(car.year) },
    { icon: GaugeIcon, v: formatKm(car.kmDriven) },
    { icon: FuelIcon, v: car.fuel },
    { icon: GearIcon, v: car.transmission },
    { icon: UserIcon, v: ownerLabel(car.owners) },
  ];

  return (
    <section
      className="relative isolate overflow-hidden border-b border-ink-100"
      style={{ backgroundColor: STUDIO }}
      aria-roledescription="carousel"
      aria-label="Featured cars"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_60%_40%_at_50%_0%,rgba(255,179,71,0.2),transparent_70%)]" />

      <div className="container-x py-6 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
          <div>
            <nav aria-label="Breadcrumb" className="text-xs text-ink-500 sm:text-sm">
              <Link href="/" className="hover:text-ink-900">Home</Link> <span aria-hidden>/</span> <span className="text-ink-900">Buy Cars</span>
            </nav>
            <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-ink-900 sm:text-3xl">Pre-owned cars for sale</h1>
          </div>
          <p className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.28em] text-ink-500 sm:text-[11px]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 pulse-dot" />
            {total} {total === 1 ? "car" : "cars"} in stock
          </p>
        </div>

        <div className="relative mt-5 grid items-center gap-5 sm:mt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:gap-10">
          {/* Brand wordmark behind everything, like the home hero */}
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={car.brand}
              aria-hidden
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -30 }}
              transition={{ duration: 0.7, ease: EASE }}
              className="pointer-events-none absolute -top-4 left-0 -z-10 hidden select-none whitespace-nowrap font-display text-[9rem] font-extrabold uppercase leading-none tracking-tight text-transparent [-webkit-text-stroke:1.5px_rgba(11,13,18,0.07)] lg:block"
            >
              {car.brand}
            </motion.span>
          </AnimatePresence>

          {/* Photo */}
          <div className="relative lg:order-2">
            <div className="relative aspect-[16/10] overflow-hidden rounded-3xl bg-ink-100 shadow-[0_30px_60px_-30px_rgba(11,13,18,0.45)] ring-1 ring-ink-900/5">
              <AnimatePresence initial={false} custom={dir}>
                <motion.div
                  key={car.slug}
                  custom={dir}
                  variants={{
                    enter: (d: number) => ({ opacity: 0, x: reduce ? 0 : d * 60, scale: 1.04 }),
                    center: { opacity: 1, x: 0, scale: 1 },
                    exit: (d: number) => ({ opacity: 0, x: reduce ? 0 : d * -60 }),
                  }}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.7, ease: EASE }}
                  drag={n > 1 ? "x" : false}
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.25}
                  onDragEnd={(_, info) => {
                    if (info.offset.x < -60 || info.velocity.x < -400) go(1);
                    else if (info.offset.x > 60 || info.velocity.x > 400) go(-1);
                  }}
                  className="absolute inset-0 cursor-grab active:cursor-grabbing"
                >
                  <Link href={`/cars/${car.slug}`} draggable={false} tabIndex={-1} aria-hidden className="block h-full w-full">
                    <img
                      src={imageUrl(car.image.file, 1200)}
                      srcSet={`${imageUrl(car.image.file, 480)} 480w, ${imageUrl(car.image.file, 1200)} 1200w`}
                      sizes="(min-width: 1024px) 58vw, 100vw"
                      alt=""
                      width={car.image.width || 1200}
                      height={car.image.height || 750}
                      draggable={false}
                      fetchPriority={index === 0 ? "high" : "auto"}
                      className="h-full w-full select-none object-cover"
                    />
                  </Link>
                </motion.div>
              </AnimatePresence>

              <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-ink-950/40 to-transparent" />

              {car.booked && (
                <span className="absolute left-3 top-3 rounded-full bg-brand-300 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-ink-900">Booked</span>
              )}

              {n > 1 && (
                <>
                  <button type="button" onClick={() => go(-1)} aria-label="Previous car" className="absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink-900 shadow ring-1 ring-ink-900/5 backdrop-blur transition hover:bg-white sm:flex">
                    <ArrowLeft size={18} />
                  </button>
                  <button type="button" onClick={() => go(1)} aria-label="Next car" className="absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink-900 shadow ring-1 ring-ink-900/5 backdrop-blur transition hover:bg-white sm:flex">
                    <ArrowRight size={18} />
                  </button>
                </>
              )}

              <span className="absolute bottom-3 right-3 rounded-full bg-ink-950/60 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white backdrop-blur">
                {index + 1} / {n}
              </span>
            </div>
          </div>

          {/* Details */}
          <div className="relative lg:order-1" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={car.slug}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.45, ease: EASE }}
              >
                <p className="text-[10px] font-bold uppercase tracking-[0.32em] text-brand-600 sm:text-[11px]">Featured · {car.brand}</p>
                <h2 className="mt-2 font-display text-2xl font-extrabold leading-tight tracking-tight text-ink-900 sm:text-4xl">
                  <Link href={`/cars/${car.slug}`} className="hover:text-brand-600">{car.title}</Link>
                </h2>
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {specs.map((s) => (
                    <li key={s.v} className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-ink-700 ring-1 ring-inset ring-ink-900/10">
                      <s.icon size={12} className="shrink-0 text-brand-500" /> {s.v}
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex items-end gap-4">
                  <p className="font-display text-3xl font-extrabold leading-none text-ink-900 sm:text-4xl">{formatPrice(car.price)}</p>
                  <p className="pb-0.5 text-xs text-ink-500">
                    EMI from <span className="font-bold text-brand-600">₹{emi(car.price).toLocaleString("en-IN")}/mo*</span>
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>

            <div className="mt-5 flex flex-wrap items-center gap-4">
              <Link href={`/cars/${car.slug}`} className="btn-dark btn-shimmer group !px-7 !py-3">
                View car <ArrowRight size={17} className="transition group-hover:translate-x-1" />
              </Link>
              <a href="#results" className="text-sm font-semibold text-ink-600 underline-offset-4 hover:text-ink-900 hover:underline">
                See all cars ↓
              </a>
            </div>

            {n > 1 && (
              <div className="mt-6 flex items-center gap-1.5" role="tablist" aria-label="Choose car">
                {slides.map((s, i) => (
                  <button
                    key={s.slug}
                    type="button"
                    role="tab"
                    aria-selected={i === index}
                    aria-label={s.title}
                    onClick={() => jump(i)}
                    className={`relative h-1.5 overflow-hidden rounded-full transition-all duration-300 ${i === index ? "w-10 bg-ink-900/15" : "w-4 bg-ink-900/15 hover:bg-ink-900/30"}`}
                  >
                    {i === index && (
                      <motion.span
                        key={`${index}-${paused}`}
                        className="absolute inset-y-0 left-0 rounded-full bg-brand-500"
                        initial={{ width: paused || reduce ? "100%" : "0%" }}
                        animate={{ width: "100%" }}
                        transition={{ duration: paused || reduce ? 0 : INTERVAL / 1000, ease: "linear" }}
                      />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
