import Link from "next/link";
import { carTitle, emi, formatKm, formatPrice, ownerLabel } from "@/lib/format";
import { imageUrl } from "@/lib/cars";
import { CarIcon, FuelIcon, GaugeIcon, GearIcon } from "@/components/icons";

type CardCar = {
  slug: string;
  brand: string;
  model: string;
  variant: string | null;
  year: number;
  price: number;
  kmDriven: number;
  fuel: string;
  transmission: string;
  owners: number;
  status: string;
  regState: string | null;
  images: { file: string; width: number; height: number }[];
};

export function CarCard({ car, priority = false }: { car: CardCar; priority?: boolean }) {
  const img = car.images[0];
  const title = carTitle(car);
  const sold = car.status === "SOLD";
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-lift">
      <div className="relative aspect-[4/3] overflow-hidden bg-ink-50">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageUrl(img.file, 480)}
            srcSet={`${imageUrl(img.file, 480)} 480w, ${imageUrl(img.file, 1200)} 1200w`}
            sizes="(min-width:1280px) 300px, (min-width:768px) 45vw, 92vw"
            alt={title}
            width={img.width}
            height={img.height}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            className={`h-full w-full object-cover transition duration-500 group-hover:scale-[1.04] ${sold ? "grayscale" : ""}`}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-ink-300">
            <CarIcon size={56} />
          </div>
        )}
        {car.status !== "AVAILABLE" && (
          <span className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ${sold ? "bg-ink-900 text-white" : "bg-gold-300 text-ink-900"}`}>
            {sold ? "Sold" : "Booked"}
          </span>
        )}
        <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-ink-700 backdrop-blur">
          {ownerLabel(car.owners)}
          {car.regState ? ` · ${car.regState}` : ""}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-base font-bold leading-snug text-ink-900">
          <Link href={`/cars/${car.slug}`} className="after:absolute after:inset-0">
            {title}
          </Link>
        </h3>
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Key specs">
          <li className="chip"><GaugeIcon size={13} />{formatKm(car.kmDriven)}</li>
          <li className="chip"><FuelIcon size={13} />{car.fuel}</li>
          <li className="chip"><GearIcon size={13} />{car.transmission}</li>
        </ul>
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <div>
            <p className="font-display text-xl font-extrabold text-ink-900">{formatPrice(car.price)}</p>
            {!sold && <p className="text-xs text-ink-500">EMI from ₹{emi(car.price).toLocaleString("en-IN")}/mo*</p>}
          </div>
          <span className="relative z-10 rounded-full bg-ink-900 px-4 py-2 text-xs font-semibold text-white transition group-hover:bg-gold-400 group-hover:text-ink-900">
            View
          </span>
        </div>
      </div>
    </article>
  );
}
