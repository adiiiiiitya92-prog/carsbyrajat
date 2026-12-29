import { Fragment } from "react";
import Link from "next/link";
import { useSearchParams } from "react-router";
import type { LoaderData } from "@server/loaders";
import { parseFilters, type CarFilters } from "@/lib/filters";
import { waHref } from "@/lib/site";
import { adClickHref } from "@/lib/api";
import { useLoader } from "@/lib/loader";
import { Meta } from "@/components/Meta";
import { PageLoading } from "@/components/PageBoundary";
import { imageUrl } from "@/lib/format";
import { HOME_BUDGETS, BUDGETS } from "@/lib/constants";
import { AdCard } from "@/components/site/Ads";
import { CarCard } from "@/components/site/CarCard";
import { CarSectionSlider } from "@/components/site/CarSectionSlider";
import { CatalogueToolbar } from "@/components/site/CatalogueToolbar";
import { WhatsAppIcon, CarIcon } from "@/components/icons";

function CarsMeta({ f }: { f: CarFilters }) {
  const bits = [f.brand, f.model, f.body, f.fuel, f.transmission].filter(Boolean).join(" ");
  const title = bits ? `Used ${bits} Cars for Sale in Nagpur` : "Buy Used Cars in Nagpur";
  const filtered = Object.entries(f).some(([k, v]) => k !== "page" && v) || (f.page ?? 1) > 1;
  return <Meta title={title} description={`Browse ${bits ? bits + " " : ""}second-hand cars for sale at Cars By Rajat, Nagpur. Inspected cars, transparent prices, easy finance and RC transfer.`} canonical="/cars" noindex={filtered} />;
}

/** One car per swipe on phones, with the next one peeking in. */
const SLIDE = "w-[86vw] max-w-[380px] shrink-0 snap-start sm:w-auto sm:max-w-none";

/** Budget sliders show two cards per screen on phones; photo `sizes` must match those widths. */
const TWO_UP_ITEM = "w-[44vw] max-w-[300px] sm:w-[290px]";
const TWO_UP_SIZES = "(min-width: 640px) 290px, (min-resolution: 2.5dppx) 30vw, 44vw";

/** Budget bracket labels for the slider view header + switch chips. */
const BUDGET_LABELS = new Map<string, string>(
  [...BUDGETS, ...HOME_BUDGETS].map((b) => [b.value, b.label])
);

export default function CarsPage() {
  const [params] = useSearchParams();
  const sp = Object.fromEntries(params);
  const f = parseFilters(sp);
  const data = useLoader("cars", sp);
  if (!data) return <PageLoading />;

  // "Shop by budget" entry: a bare ?budget=… with no other filters shows a slider view
  // (mobile + desktop) plus a random-cars rail, instead of the paginated grid.
  if (data.view === "budget") {
    return (
      <>
        <CarsMeta f={f} />
        <BudgetView data={data} />
      </>
    );
  }

  const page = f.page || 1;
  const { cars, available, pages, s, ads } = data;
  // One ad after every AD_EVERY cars, cycling through the live ads (offset by page so each page shows a different one first).
  const AD_EVERY = 6;
  const adAfter = (idx: number) => {
    if (!ads.length || (idx + 1) % AD_EVERY !== 0 || idx === cars.length - 1) return null;
    const a = ads[((idx + 1) / AD_EVERY - 1 + (page - 1)) % ads.length];
    return { ...a, imageSrc: a.image ? imageUrl(a.image, 1200) : null, href: adClickHref(a.id) };
  };

  const pageHref = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(f)) if (v && k !== "page") q.set(k, String(v));
    if (p > 1) q.set("page", String(p));
    return `/cars${q.size ? `?${q}` : ""}`;
  };

  return (
    <>
      <CarsMeta f={f} />
      {/* Kept for search engines and screen readers; the page opens straight on the search and cars. */}
      <h1 className="sr-only">{f.model ? `Used ${f.brand ? `${f.brand} ` : ""}${f.model} cars` : "Pre-owned cars for sale in Nagpur"}</h1>

      <div className="container-x pb-6 pt-0 lg:pb-10 lg:pt-8">
        <div className="min-w-0">
          <CatalogueToolbar f={f} available={available} />
          {cars.length > 0 ? (
            <>
              {/* Phones: swipe sideways from car to car. Larger screens: a grid. */}
              <ul
                aria-label="Cars"
                className="-mx-4 mt-3 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 scrollbar-none sm:mx-0 sm:mt-4 sm:grid sm:snap-none sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3 2xl:grid-cols-4"
              >
                {cars.map((car, idx) => {
                  const ad = adAfter(idx);
                  return (
                    <Fragment key={car.id}>
                      <li className={SLIDE}>
                        <CarCard car={car} priority={idx < 2} whatsapp={s.whatsapp} />
                      </li>
                      {ad && (
                        <li className={SLIDE}>
                          <AdCard ad={ad} />
                        </li>
                      )}
                    </Fragment>
                  );
                })}
                {page < pages && (
                  <li className={`${SLIDE} sm:hidden`}>
                    <Link href={pageHref(page + 1)} className="flex h-full min-h-64 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-ink-300 bg-ink-50 p-6 text-center font-semibold text-ink-900">
                      <span className="text-3xl" aria-hidden>→</span>
                      More cars
                      <span className="text-xs font-normal text-ink-500">Page {page + 1} of {pages}</span>
                    </Link>
                  </li>
                )}
              </ul>
              {cars.length > 1 && <p className="mt-1 text-center text-xs text-ink-400 sm:hidden">Swipe to see more cars →</p>}
              {pages > 1 && (
                <nav aria-label="Pagination" className="mt-6 flex flex-wrap sm:mt-10 items-center justify-center gap-2">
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
            <div className="mt-4 rounded-2xl border border-dashed border-ink-200 p-10 text-center">
              <CarIcon size={44} className="mx-auto text-ink-300" />
              <h2 className="mt-4 font-display text-xl font-bold text-ink-900">No cars match your search</h2>
              <p className="mt-2 text-ink-500">Try another name or budget — or tell us what you want and we&apos;ll source it.</p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link href="/cars?view=grid" className="btn-outline">Show all cars</Link>
                <a href={waHref(s.whatsapp, "Hi, I'm looking for a specific car. Can you help?")} target="_blank" rel="noopener noreferrer" className="btn-wa">
                  <WhatsAppIcon size={18} /> Request a car
                </a>
              </div>
            </div>
          )}
          <p className="mt-6 text-xs text-ink-400 sm:mt-10">*EMI is indicative (9.5% p.a., 60 months, 80% funding). Final terms depend on the lender.</p>
        </div>
      </div>
    </>
  );
}

/* ───────────────────────── BUDGET SLIDER VIEW ─────────────────────────
   Shown when a budget bracket is tapped on the home "What's your budget?" cards.
   Cars in the bracket are presented as a horizontal slider (mobile + desktop)
   and a shuffled "random cars" rail follows further down the page. */
function BudgetView({ data }: { data: Extract<LoaderData<"cars">, { view: "budget" }> }) {
  const { budget, bracketCars, randomCars, s } = data;
  const label = BUDGET_LABELS.get(budget) ?? "your budget";

  return (
    <>
      <section className="border-b border-ink-100 bg-gradient-to-b from-ink-50 to-white">
        <div className="container-x py-4 sm:py-8">
          <nav aria-label="Breadcrumb" className="text-sm text-ink-500">
            <Link href="/" className="hover:text-ink-900">Home</Link> <span aria-hidden>/</span>{" "}
            <Link href="/cars" className="hover:text-ink-900">Buy Cars</Link> <span aria-hidden>/</span>{" "}
            <span className="text-ink-900">{label}</span>
          </nav>
          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-ink-900 sm:text-4xl">
            Cars <span className="text-brand-gradient">{label}</span>
          </h1>

          {/* Budget switch chips */}
          <div className="mt-4 flex items-center gap-2.5 overflow-x-auto scrollbar-none pb-1 text-xs font-semibold sm:text-sm">
            {HOME_BUDGETS.map((b) => {
              const active = b.value === budget;
              return (
                <Link
                  key={b.value}
                  href={`/cars?budget=${b.value}`}
                  aria-current={active ? "true" : undefined}
                  className={`shrink-0 rounded-full border px-4 py-2 transition-all duration-200 active:scale-95 ${
                    active
                      ? "border-ink-900 bg-ink-900 text-white shadow-sm"
                      : "border-ink-200 bg-white text-ink-700 hover:-translate-y-0.5 hover:border-brand-400 hover:text-brand-700 hover:shadow-xs"
                  }`}
                >
                  {b.label}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <div className="container-x space-y-14 pb-28 pt-8 sm:space-y-20 sm:pb-16 sm:pt-12">
        {bracketCars.length > 0 ? (
          <CarSectionSlider
            eyebrow="Shop by budget"
            title={`Cars ${label}`}
            subtitle={`${bracketCars.length} ${bracketCars.length === 1 ? "car" : "cars"} available in this range — swipe to explore.`}
            cars={bracketCars}
            viewAllHref={`/cars?budget=${budget}&view=grid`}
            viewAllText="See all in grid"
            whatsapp={s.whatsapp}
            priorityFirst
            itemClassName={TWO_UP_ITEM}
            imageSizes={TWO_UP_SIZES}
          />
        ) : (
          <div className="rounded-2xl border border-dashed border-ink-200 p-10 text-center">
            <CarIcon size={44} className="mx-auto text-ink-300" />
            <h2 className="mt-4 font-display text-xl font-bold text-ink-900">No cars in {label} right now</h2>
            <p className="mt-2 text-ink-500">Tell us what you&apos;re looking for and we&apos;ll source it for you.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/cars" className="btn-outline">Browse all cars</Link>
              <a href={waHref(s.whatsapp, `Hi, I'm looking for a car ${label}. Can you help?`)} target="_blank" rel="noopener noreferrer" className="btn-wa">
                <WhatsAppIcon size={18} /> Request a car
              </a>
            </div>
          </div>
        )}

        {randomCars.length > 0 && (
          <CarSectionSlider
            eyebrow="You might also like"
            title="More cars from our stock"
            subtitle="A fresh mix from across every budget — picked at random for you."
            cars={randomCars}
            viewAllHref="/cars"
            viewAllText="View all cars"
            whatsapp={s.whatsapp}
            itemClassName={TWO_UP_ITEM}
            imageSizes={TWO_UP_SIZES}
          />
        )}

        <p className="text-xs text-ink-400">*EMI is indicative (9.5% p.a., 60 months, 80% funding). Final terms depend on the lender.</p>
      </div>
    </>
  );
}
