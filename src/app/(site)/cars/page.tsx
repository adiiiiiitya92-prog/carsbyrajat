import Link from "next/link";
import type { Metadata } from "next";
import { getBrands, getFeaturedCars, parseFilters, searchCars } from "@/lib/cars";
import { carTitle } from "@/lib/format";
import { getSettings, waHref } from "@/lib/site";
import { CarCard } from "@/components/site/CarCard";
import { CarsHeroSlider, type HeroSlide } from "@/components/site/CarsHeroSlider";
import { Filters } from "@/components/site/Filters";
import { WhatsAppIcon, CarIcon } from "@/components/icons";

type SP = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const f = parseFilters(await searchParams);
  const bits = [f.brand, f.body, f.fuel, f.transmission].filter(Boolean).join(" ");
  const title = bits ? `Used ${bits} Cars for Sale in Nagpur` : "Buy Used Cars in Nagpur";
  const filtered = Object.entries(f).some(([k, v]) => k !== "page" && v) || (f.page ?? 1) > 1;
  return {
    title,
    description: `Browse ${bits ? bits + " " : ""}second-hand cars for sale at Cars By Rajat, Nagpur. Inspected cars, transparent prices, easy finance and RC transfer.`,
    alternates: { canonical: "/cars" },
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

export default async function CarsPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const f = parseFilters(sp);
  const page = f.page || 1;
  const activeCount = [f.q, f.brand, f.budget, f.body, f.fuel, f.transmission].filter(Boolean).length;
  const showHero = activeCount === 0 && page === 1;
  const [{ cars, total, pages }, brands, s, featured] = await Promise.all([
    searchCars(f),
    getBrands(),
    getSettings(),
    showHero ? getFeaturedCars(6) : Promise.resolve([]),
  ]);
  const slides: HeroSlide[] = featured
    .filter((c) => c.images.length > 0)
    .map((c) => ({
      slug: c.slug,
      title: carTitle(c),
      brand: c.brand,
      year: c.year,
      price: c.price,
      kmDriven: c.kmDriven,
      fuel: c.fuel,
      transmission: c.transmission,
      owners: c.owners,
      booked: c.status === "BOOKED",
      image: { file: c.images[0].file, width: c.images[0].width, height: c.images[0].height },
    }));

  const pageHref = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(f)) if (v && k !== "page") q.set(k, String(v));
    if (p > 1) q.set("page", String(p));
    return `/cars${q.size ? `?${q}` : ""}`;
  };

  return (
    <>
      {showHero && slides.length > 0 ? (
        <CarsHeroSlider slides={slides} total={total} />
      ) : (
        <section className="border-b border-ink-100 bg-gradient-to-b from-ink-50 to-white">
          <div className="container-x py-10 sm:py-14">
            <nav aria-label="Breadcrumb" className="text-sm text-ink-500">
              <Link href="/" className="hover:text-ink-900">Home</Link> <span aria-hidden>/</span> <span className="text-ink-900">Buy Cars</span>
            </nav>
            <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink-900 sm:text-4xl">Pre-owned cars for sale</h1>
            <p className="mt-2 text-ink-600">
              {total} {total === 1 ? "car" : "cars"} found{activeCount ? ` · ${activeCount} filter${activeCount > 1 ? "s" : ""} applied` : ""}
            </p>
          </div>
        </section>
      )}

      <div id="results" className="container-x grid scroll-mt-20 gap-8 py-10 lg:grid-cols-[280px_1fr]">
        <aside aria-label="Filters">
          {/* Mobile: collapsible */}
          <details className="card group p-4 lg:hidden" open={activeCount > 0 ? undefined : undefined}>
            <summary className="flex cursor-pointer list-none items-center justify-between font-semibold text-ink-900 [&::-webkit-details-marker]:hidden">
              Filters &amp; sort {activeCount > 0 && <span className="rounded-full bg-brand-300 px-2 py-0.5 text-xs">{activeCount}</span>}
              <span aria-hidden className="text-ink-400 transition group-open:rotate-180">⌄</span>
            </summary>
            <div className="mt-4"><Filters f={f} brands={brands} prefix="m" /></div>
          </details>
          <div className="card sticky top-24 hidden p-5 lg:block">
            <Filters f={f} brands={brands} />
          </div>
        </aside>

        <div>
          {cars.length > 0 ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {cars.map((c, i) => (
                  <CarCard key={c.id} car={c} priority={i < 3} whatsapp={s.whatsapp} />
                ))}
              </div>
              {pages > 1 && (
                <nav aria-label="Pagination" className="mt-10 flex flex-wrap items-center justify-center gap-2">
                  {page > 1 && <Link href={pageHref(page - 1)} className="btn-outline !py-2" rel="prev">← Prev</Link>}
                  {Array.from({ length: pages }, (_, i) => i + 1)
                    .filter((p) => p === 1 || p === pages || Math.abs(p - page) <= 1)
                    .map((p, i, arr) => (
                      <span key={p} className="flex items-center gap-2">
                        {i > 0 && arr[i - 1] !== p - 1 && <span className="text-ink-400">…</span>}
                        <Link
                          href={pageHref(p)}
                          aria-current={p === page ? "page" : undefined}
                          className={`flex h-10 min-w-10 items-center justify-center rounded-full px-3 text-sm font-semibold ${p === page ? "bg-ink-900 text-white" : "border border-ink-200 hover:border-ink-900"}`}
                        >
                          {p}
                        </Link>
                      </span>
                    ))}
                  {page < pages && <Link href={pageHref(page + 1)} className="btn-outline !py-2" rel="next">Next →</Link>}
                </nav>
              )}
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-ink-200 p-10 text-center">
              <CarIcon size={44} className="mx-auto text-ink-300" />
              <h2 className="mt-4 font-display text-xl font-bold text-ink-900">No cars match these filters</h2>
              <p className="mt-2 text-ink-500">Try removing a filter — or tell us what you want and we&apos;ll source it.</p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link href="/cars" className="btn-outline">Clear filters</Link>
                <a href={waHref(s.whatsapp, "Hi, I'm looking for a specific car. Can you help?")} target="_blank" rel="noopener noreferrer" className="btn-wa">
                  <WhatsAppIcon size={18} /> Request a car
                </a>
              </div>
            </div>
          )}
          <p className="mt-10 text-xs text-ink-400">*EMI is indicative (9.5% p.a., 60 months, 80% funding). Final terms depend on the lender.</p>
        </div>
      </div>
    </>
  );
}
