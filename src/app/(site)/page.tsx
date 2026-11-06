import Link from "next/link";
import type { Metadata } from "next";
import { getBrands, getEnquiryOptions, getFeaturedCars, getStats } from "@/lib/cars";
import { getSettings, telHref, waHref } from "@/lib/site";
import { BUDGETS } from "@/lib/constants";
import { CarCard } from "@/components/site/CarCard";
import { QuickSearch } from "@/components/site/QuickSearch";
import { EnquiryForm } from "@/components/site/EnquiryForm";
import { Faq, faqJsonLd } from "@/components/site/Faq";
import {
  ArrowRight, CarIcon, DocIcon, InstagramIcon, PhoneIcon, RupeeIcon, ShieldIcon, SwapIcon, WhatsAppIcon, StarIcon,
} from "@/components/icons";

export const revalidate = 600;

export const metadata: Metadata = {
  title: { absolute: "Cars By Rajat | Trusted Second Hand Cars in Nagpur" },
  description:
    "Buy handpicked, inspected second-hand cars in Nagpur from Cars By Rajat. Transparent pricing, easy finance, exchange and complete RC transfer. Enquire in seconds.",
  alternates: { canonical: "/" },
};

const WHY = [
  { icon: ShieldIcon, title: "Inspected & Verified", text: "Every car is checked for engine, body, electricals and accident history before it reaches you." },
  { icon: RupeeIcon, title: "Transparent Pricing", text: "Fair, upfront prices with no hidden charges. What you see is what you pay." },
  { icon: DocIcon, title: "RC Transfer Handled", text: "We take care of the complete paperwork — RC transfer, NOC and insurance." },
  { icon: SwapIcon, title: "Easy Finance & Exchange", text: "Quick loan approvals and the best value for your old car in exchange." },
];

const BODY_TILES = [
  { label: "SUV", href: "/cars?body=SUV" },
  { label: "Sedan", href: "/cars?body=Sedan" },
  { label: "Hatchback", href: "/cars?body=Hatchback" },
  { label: "Luxury", href: "/cars?body=Luxury" },
  { label: "MUV", href: "/cars?body=MUV" },
  { label: "Automatic", href: "/cars?transmission=Automatic" },
];

export default async function HomePage() {
  const [cars, brands, options, stats, s] = await Promise.all([
    getFeaturedCars(8),
    getBrands(),
    getEnquiryOptions(),
    getStats(),
    getSettings(),
  ]);
  const wa = waHref(s.whatsapp, "Hi Cars By Rajat, I'm looking for a car. Please help me choose.");

  return (
    <>
      {/* ───────────── HERO ───────────── */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#eef1f6] via-white to-white">
        <div className="mx-auto max-w-[1600px]">
          <picture>
            <source media="(max-width: 767px)" srcSet="/images/hero-768.webp" />
            <source media="(max-width: 1279px)" srcSet="/images/hero-1280.webp" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/hero-1532.webp"
              alt="Cars By Rajat — premium blue sports car in a bright showroom"
              width={1532}
              height={1027}
              fetchPriority="high"
              decoding="async"
              className="mx-auto h-auto w-full max-w-[1532px] select-none [mask-image:linear-gradient(to_bottom,black_82%,transparent)]"
            />
          </picture>
        </div>

        <div className="container-x relative z-10 -mt-10 pb-12 sm:-mt-20 lg:-mt-36">
          <div className="animate-fade-up rounded-3xl border border-white/70 bg-white/85 p-5 shadow-lift backdrop-blur-xl sm:p-8">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <p className="eyebrow">Nagpur&apos;s trusted pre-owned car dealer</p>
                <h1 className="mt-3 font-display text-3xl font-extrabold leading-[1.1] tracking-tight text-ink-900 sm:text-4xl lg:text-5xl">
                  Drive home a car you can <span className="text-gold-gradient">truly trust.</span>
                </h1>
                <p className="mt-3 text-base text-ink-600 sm:text-lg">
                  Handpicked, inspected second-hand cars with transparent pricing, easy finance and complete paperwork.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link href="/cars" className="btn-gold !px-6 !py-3.5">
                  Browse Cars <ArrowRight size={18} />
                </Link>
                <Link href="/sell-your-car" className="btn-outline !px-6 !py-3.5">
                  Sell Your Car
                </Link>
              </div>
            </div>
            <div className="mt-6 border-t border-ink-100 pt-6">
              <QuickSearch brands={brands.map((b) => b.brand)} />
            </div>
          </div>

          {/* Trust strip — real numbers only */}
          <dl className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { k: stats.available > 0 ? `${stats.available}+` : "New", v: "Cars in stock" },
              { k: s.instagramFollowers || "43K+", v: "Instagram family" },
              { k: "100%", v: "RC transfer support" },
              { k: "Same day", v: "Test drive booking" },
            ].map((x) => (
              <div key={x.v} className="rounded-2xl border border-ink-100 bg-white p-4 text-center shadow-card sm:p-5">
                <dt className="sr-only">{x.v}</dt>
                <dd className="font-display text-2xl font-extrabold text-ink-900 sm:text-3xl">{x.k}</dd>
                <dd className="mt-1 text-xs font-medium uppercase tracking-wider text-ink-500">{x.v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ───────────── FEATURED ───────────── */}
      <section className="py-16 sm:py-20" aria-labelledby="featured-h">
        <div className="container-x">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Fresh arrivals</p>
              <h2 id="featured-h" className="h-section mt-2">Featured cars</h2>
            </div>
            <Link href="/cars" className="group inline-flex items-center gap-2 text-sm font-semibold text-ink-900">
              View all cars <ArrowRight size={18} className="transition group-hover:translate-x-1" />
            </Link>
          </div>
          {cars.length > 0 ? (
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {cars.map((c, i) => (
                <CarCard key={c.id} car={c} priority={i < 2} />
              ))}
            </div>
          ) : (
            <div className="mt-10 rounded-2xl border border-dashed border-ink-200 p-10 text-center">
              <CarIcon size={40} className="mx-auto text-ink-300" />
              <p className="mt-3 font-semibold text-ink-900">New stock arriving soon</p>
              <p className="mt-1 text-sm text-ink-500">Tell us what you&apos;re looking for and we&apos;ll find it for you.</p>
              <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-wa mt-5">
                <WhatsAppIcon size={18} /> Tell us on WhatsApp
              </a>
            </div>
          )}
        </div>
      </section>

      {/* ───────────── BROWSE ───────────── */}
      <section className="bg-ink-50 py-16 sm:py-20" aria-labelledby="browse-h">
        <div className="container-x grid gap-10 lg:grid-cols-2">
          <div>
            <p className="eyebrow">Shop by budget</p>
            <h2 id="browse-h" className="h-section mt-2">Find a car that fits</h2>
            <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {BUDGETS.map((b) => (
                <Link
                  key={b.value}
                  href={`/cars?budget=${b.value}`}
                  className="group flex items-center justify-between rounded-2xl border border-ink-100 bg-white px-5 py-4 font-semibold text-ink-900 transition hover:border-gold-400 hover:shadow-card"
                >
                  {b.label}
                  <ArrowRight size={18} className="text-ink-300 transition group-hover:translate-x-1 group-hover:text-gold-500" />
                </Link>
              ))}
            </div>
          </div>
          <div>
            <p className="eyebrow">Shop by type</p>
            <h2 className="h-section mt-2">Pick your style</h2>
            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {BODY_TILES.map((b) => (
                <Link
                  key={b.label}
                  href={b.href}
                  className="group flex aspect-[4/3] flex-col items-center justify-center gap-3 rounded-2xl border border-ink-100 bg-white font-semibold text-ink-900 transition hover:-translate-y-0.5 hover:border-gold-400 hover:shadow-card"
                >
                  <CarIcon size={34} className="text-ink-400 transition group-hover:text-gold-500" />
                  {b.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ───────────── WHY US ───────────── */}
      <section className="relative overflow-hidden bg-ink-900 py-16 text-white sm:py-24" aria-labelledby="why-h">
        <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[30rem] w-[30rem] rounded-full bg-gold-400/15 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-40 -left-40 h-[30rem] w-[30rem] rounded-full bg-royal-500/20 blur-3xl" />
        <div className="container-x relative">
          <div className="max-w-2xl">
            <p className="eyebrow !text-gold-300 before:!bg-gold-300">Why Cars By Rajat</p>
            <h2 id="why-h" className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Buying a used car should feel like buying <span className="text-gold-gradient">new.</span>
            </h2>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WHY.map((w) => (
              <div key={w.title} className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 transition hover:border-gold-400/50 hover:bg-white/[0.07]">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gold-gradient text-ink-900">
                  <w.icon size={24} />
                </div>
                <h3 className="mt-5 font-display text-lg font-semibold">{w.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-300">{w.text}</p>
              </div>
            ))}
          </div>

          {/* How it works */}
          <ol className="mt-16 grid gap-6 border-t border-white/10 pt-12 md:grid-cols-3">
            {[
              { n: "01", t: "Choose your car", d: "Browse our stock or tell us your budget and preferences." },
              { n: "02", t: "Enquire in seconds", d: "Pick the car, share your number — we call you right back." },
              { n: "03", t: "Test drive & drive home", d: "Inspect, test drive and we handle finance & paperwork." },
            ].map((s) => (
              <li key={s.n} className="flex gap-5">
                <span className="font-display text-4xl font-extrabold text-gold-gradient">{s.n}</span>
                <div>
                  <h3 className="font-display text-lg font-semibold">{s.t}</h3>
                  <p className="mt-1 text-sm text-ink-300">{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ───────────── SELL CTA + INSTAGRAM ───────────── */}
      <section className="py-16 sm:py-20">
        <div className="container-x grid gap-6 lg:grid-cols-5">
          <div className="relative overflow-hidden rounded-3xl bg-gold-gradient p-8 sm:p-10 lg:col-span-3">
            <div aria-hidden className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/25 blur-2xl" />
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-ink-800">Sell or exchange</p>
            <h2 className="mt-3 max-w-md font-display text-3xl font-extrabold tracking-tight text-ink-900 sm:text-4xl">
              Get the best price for your car — today.
            </h2>
            <p className="mt-3 max-w-md text-ink-800">Free evaluation, instant payment and all paperwork handled by our team.</p>
            <Link href="/sell-your-car" className="btn-dark mt-7 !px-7 !py-3.5">
              Get a Free Quote <ArrowRight size={18} />
            </Link>
          </div>
          <a
            href={s.instagram || "#"}
            target="_blank"
            rel="noopener noreferrer"
            className="group relative flex flex-col justify-between overflow-hidden rounded-3xl bg-ink-900 p-8 text-white sm:p-10 lg:col-span-2"
          >
            <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(214,41,118,.35),transparent_50%),radial-gradient(circle_at_20%_90%,rgba(250,126,30,.3),transparent_50%)]" />
            <div className="relative">
              <InstagramIcon size={36} />
              <p className="mt-6 font-display text-4xl font-extrabold">{s.instagramFollowers || "43K+"}</p>
              <p className="text-ink-300">people follow our daily stock updates</p>
            </div>
            <span className="relative mt-8 inline-flex items-center gap-2 font-semibold">
              Follow @carsbyrajat <ArrowRight size={18} className="transition group-hover:translate-x-1" />
            </span>
          </a>
        </div>
      </section>

      {/* ───────────── ENQUIRY ───────────── */}
      <section id="enquire" className="scroll-mt-24 bg-ink-50 py-16 sm:py-20" aria-labelledby="enq-h">
        <div className="container-x grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <p className="eyebrow">Quick enquiry</p>
            <h2 id="enq-h" className="h-section mt-2">Tell us which car you like.<br className="hidden sm:block" /> We&apos;ll call you back.</h2>
            <p className="mt-4 max-w-lg text-ink-600">
              Select a car from our stock (or let us help you choose), leave your number and our team will reach out with
              price, photos and a test-drive slot.
            </p>
            <div className="mt-8 grid gap-3 sm:max-w-md">
              <a href={telHref(s.phone)} className="flex items-center gap-4 rounded-2xl border border-ink-100 bg-white p-4 transition hover:border-gold-400">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ink-900 text-white"><PhoneIcon size={20} /></span>
                <span><span className="block text-xs text-ink-500">Call us</span><span className="font-semibold text-ink-900">{s.phone}</span></span>
              </a>
              <a href={wa} target="_blank" rel="noopener noreferrer" className="flex items-center gap-4 rounded-2xl border border-ink-100 bg-white p-4 transition hover:border-gold-400">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1faa53] text-white"><WhatsAppIcon size={20} /></span>
                <span><span className="block text-xs text-ink-500">WhatsApp</span><span className="font-semibold text-ink-900">Chat instantly</span></span>
              </a>
            </div>
            <p className="mt-8 flex items-center gap-2 text-sm text-ink-500">
              <StarIcon size={16} className="text-gold-500" /> No spam. Your number is only used to respond to your enquiry.
            </p>
          </div>
          <div className="card p-6 sm:p-8">
            <EnquiryForm options={options} whatsapp={s.whatsapp} />
          </div>
        </div>
      </section>

      {/* ───────────── FAQ ───────────── */}
      <section className="py-16 sm:py-20" aria-labelledby="faq-h">
        <div className="container-x grid gap-10 lg:grid-cols-3">
          <div>
            <p className="eyebrow">FAQ</p>
            <h2 id="faq-h" className="h-section mt-2">Questions, answered.</h2>
            <p className="mt-4 text-ink-600">Can&apos;t find what you need? Call or WhatsApp us anytime.</p>
            <Link href="/contact" className="btn-outline mt-6">Contact us</Link>
          </div>
          <div className="lg:col-span-2">
            <Faq />
          </div>
        </div>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd()).replace(/</g, "\\u003c") }} />
    </>
  );
}
