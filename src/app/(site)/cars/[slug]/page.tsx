import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getCarBySlug, getSimilarCars, imageUrl } from "@/lib/cars";
import { carTitle, emi, formatKm, formatPrice, ownerLabel } from "@/lib/format";
import { getSettings, telHref, waHref, SITE_URL } from "@/lib/site";
import { Gallery } from "@/components/site/Gallery";
import { EnquiryForm } from "@/components/site/EnquiryForm";
import { CarSectionSlider } from "@/components/site/CarSectionSlider";
import { ViewBeacon } from "@/components/site/ViewBeacon";
import { EmiCalculator } from "@/components/site/EmiCalculator";
import { ShareCarPdfButton } from "@/components/site/ShareCarPdfButton";
import { Reveal } from "@/components/motion";
import {
  CalendarIcon, CheckIcon, FuelIcon, GaugeIcon, GearIcon, PhoneIcon, ShieldIcon, UserIcon, WhatsAppIcon, CarIcon, DocIcon, PinIcon,
} from "@/components/icons";

export const revalidate = 600;
export const dynamicParams = true;
export async function generateStaticParams() {
  return []; // rendered on first request, then cached (ISR)
}

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const car = await getCarBySlug(slug);
  if (!car) return { title: "Car not found", robots: { index: false } };
  const title = `${carTitle(car)} for Sale in Nagpur – ${formatPrice(car.price)}`;
  const description = `Buy used ${carTitle(car)}, ${formatKm(car.kmDriven)}, ${car.fuel}, ${car.transmission}, ${ownerLabel(car.owners)}. Inspected car at ${formatPrice(car.price)} from Cars By Rajat, Nagpur.`;
  const img = car.images[0];
  return {
    title,
    description,
    alternates: { canonical: `/cars/${car.slug}` },
    openGraph: {
      title,
      description,
      type: "website",
      url: `/cars/${car.slug}`,
      images: img ? [{ url: imageUrl(img.file, 1200), width: img.width, height: img.height, alt: carTitle(car) }] : undefined,
    },
  };
}

export default async function CarPage({ params }: { params: Params }) {
  const { slug } = await params;
  const car = await getCarBySlug(slug);
  if (!car) notFound();
  const [similar, s] = await Promise.all([getSimilarCars(car.id, car.brand, car.price), getSettings()]);
  const title = carTitle(car);
  const sold = car.status === "SOLD";
  const features = (car.features || "").split(/[\n,]/).map((x) => x.trim()).filter(Boolean);
  const pageUrl = `${SITE_URL}/cars/${car.slug}`;
  const waText = `Hi Cars By Rajat, I'm interested in the ${title} (${formatPrice(car.price)}). ${pageUrl}`;

  const pdfCar = {
    id: car.id,
    slug: car.slug,
    brand: car.brand,
    model: car.model,
    variant: car.variant,
    year: car.year,
    price: car.price,
    kmDriven: car.kmDriven,
    fuel: car.fuel,
    transmission: car.transmission,
    bodyType: car.bodyType,
    owners: car.owners,
    color: car.color,
    regState: car.regState,
    insurance: car.insurance,
    description: car.description,
    features: car.features,
    status: car.status,
    images: car.images.map((i) => ({ file: i.file, width: i.width, height: i.height })),
  };
  const pdfDealer = {
    phone: s.phone,
    whatsapp: s.whatsapp,
    address: s.address,
    pageUrl,
  };

  const specs = [
    { icon: CalendarIcon, k: "Year", v: String(car.year) },
    { icon: GaugeIcon, k: "KM Driven", v: formatKm(car.kmDriven) },
    { icon: FuelIcon, k: "Fuel", v: car.fuel },
    { icon: GearIcon, k: "Transmission", v: car.transmission },
    { icon: UserIcon, k: "Ownership", v: ownerLabel(car.owners) },
    car.bodyType && { icon: CarIcon, k: "Body type", v: car.bodyType },
    car.regState && { icon: PinIcon, k: "Registration", v: car.regState },
    car.insurance && { icon: ShieldIcon, k: "Insurance", v: car.insurance },
    car.color && { icon: DocIcon, k: "Colour", v: car.color },
  ].filter(Boolean) as { icon: typeof CalendarIcon; k: string; v: string }[];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Car",
    name: title,
    brand: { "@type": "Brand", name: car.brand },
    model: car.model,
    vehicleModelDate: String(car.year),
    mileageFromOdometer: { "@type": "QuantitativeValue", value: car.kmDriven, unitCode: "KMT" },
    fuelType: car.fuel,
    vehicleTransmission: car.transmission,
    numberOfPreviousOwners: car.owners,
    itemCondition: "https://schema.org/UsedCondition",
    image: car.images.map((i) => `${SITE_URL}${imageUrl(i.file, 1200)}`),
    url: pageUrl,
    offers: {
      "@type": "Offer",
      price: car.price,
      priceCurrency: "INR",
      availability: sold ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
      seller: { "@type": "AutoDealer", name: "Cars By Rajat" },
    },
  };

  return (
    <>
      <div className="container-x py-6 sm:py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Breadcrumb" className="text-sm text-ink-500">
            <Link href="/" className="hover:text-ink-900">Home</Link> <span aria-hidden>/</span>{" "}
            <Link href="/cars" className="hover:text-ink-900">Buy Cars</Link> <span aria-hidden>/</span>{" "}
            <span className="text-ink-900">{car.brand} {car.model}</span>
          </nav>
          <ShareCarPdfButton car={pdfCar} dealer={pdfDealer} variant="compact" />
        </div>

        <div className="mt-5 grid gap-8 lg:grid-cols-[1.45fr_1fr] lg:gap-12">
          <div className="min-w-0">
            <Gallery images={car.images} title={title} />

            <section className="mt-10" aria-labelledby="specs-h">
              <h2 id="specs-h" className="font-display text-xl font-bold text-ink-900">Overview</h2>
              <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {specs.map((x) => (
                  <div key={x.k} className="flex items-center gap-3 rounded-2xl border border-ink-100 p-4">
                    <x.icon size={22} className="shrink-0 text-brand-500" />
                    <div className="min-w-0">
                      <dt className="text-xs text-ink-500">{x.k}</dt>
                      <dd className="truncate font-semibold text-ink-900">{x.v}</dd>
                    </div>
                  </div>
                ))}
              </dl>
            </section>

            {car.description && (
              <section className="mt-10" aria-labelledby="desc-h">
                <h2 id="desc-h" className="font-display text-xl font-bold text-ink-900">About this car</h2>
                <p className="mt-4 whitespace-pre-line leading-relaxed text-ink-600">{car.description}</p>
              </section>
            )}

            {features.length > 0 && (
              <section className="mt-10" aria-labelledby="feat-h">
                <h2 id="feat-h" className="font-display text-xl font-bold text-ink-900">Features</h2>
                <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                  {features.map((ft) => (
                    <li key={ft} className="flex items-center gap-2 text-ink-700">
                      <CheckIcon size={18} className="shrink-0 text-emerald-600" /> {ft}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="card p-6 sm:p-7">
              {car.status !== "AVAILABLE" && (
                <span className={`mb-3 inline-block rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ${sold ? "bg-ink-900 text-white" : "bg-brand-300 text-ink-900"}`}>
                  {sold ? "Sold" : "Booked"}
                </span>
              )}
              <h1 className="font-display text-2xl font-extrabold leading-tight tracking-tight text-ink-900 sm:text-3xl">{title}</h1>
              <p className="mt-2 text-sm text-ink-500">
                {formatKm(car.kmDriven)} · {car.fuel} · {car.transmission} · {ownerLabel(car.owners)}
              </p>
              <div className="mt-5 flex flex-wrap items-end justify-between gap-3 border-y border-ink-100 py-5">
                <div>
                  <p className="text-xs uppercase tracking-wider text-ink-500">Price</p>
                  <p className="font-display text-3xl font-extrabold text-ink-900">{formatPrice(car.price)}</p>
                </div>
                {!sold && (
                  <div className="text-right">
                    <p className="text-xs uppercase tracking-wider text-ink-500">EMI from*</p>
                    <p className="font-display text-lg font-bold text-brand-600">₹{emi(car.price).toLocaleString("en-IN")}/mo</p>
                  </div>
                )}
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <a href={telHref(s.phone)} className="btn-dark !py-3.5"><PhoneIcon size={18} /> Call</a>
                <a href={waHref(s.whatsapp, waText)} target="_blank" rel="noopener noreferrer" className="btn-wa !py-3.5"><WhatsAppIcon size={18} /> WhatsApp</a>
              </div>
              <ShareCarPdfButton car={pdfCar} dealer={pdfDealer} />
            </div>

            {!sold ? (
              <div id="enquire" className="card mt-5 scroll-mt-24 p-6 sm:p-7">
                <h2 className="font-display text-lg font-bold text-ink-900">Book a test drive / Get best price</h2>
                <p className="mb-5 mt-1 text-sm text-ink-500">Leave your number — we&apos;ll call you back quickly.</p>
                <EnquiryForm lockedCar={{ id: car.id, label: title }} whatsapp={s.whatsapp} compact />
              </div>
            ) : (
              <div className="card mt-5 p-6 text-center">
                <p className="font-semibold text-ink-900">This car has been sold.</p>
                <p className="mt-1 text-sm text-ink-500">Want something similar? We&apos;ll find it for you.</p>
                <Link href="/cars" className="btn-brand mt-4">See available cars</Link>
              </div>
            )}
            <p className="mt-4 text-xs text-ink-400">*Indicative EMI at 9.5% p.a. for 60 months with 80% funding.</p>
          </aside>
        </div>
      </div>

      {!sold && (
        <section className="container-x pb-16 sm:pb-20" aria-labelledby="emi-h">
          <Reveal>
            <EmiCalculator price={car.price} carTitle={title} whatsapp={s.whatsapp} />
          </Reveal>
        </section>
      )}

      {similar.length > 0 && (
        <section className="bg-slate-50 border-t border-slate-200/80 py-16" aria-labelledby="sim-h">
          <div className="container-x">
            <CarSectionSlider
              eyebrow="Recommended for you"
              title={`Because you viewed ${car.year} ${car.model}`}
              subtitle="Similar inspected, certified cars available for quick booking in Nagpur"
              cars={similar}
              viewAllHref="/cars"
              viewAllText="View all matching cars"
              whatsapp={s.whatsapp}
            />
          </div>
        </section>
      )}
      <ViewBeacon id={car.id} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </>
  );
}
