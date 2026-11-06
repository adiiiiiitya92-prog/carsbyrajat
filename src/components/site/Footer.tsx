import Link from "next/link";
import { InstagramIcon, MailIcon, PhoneIcon, PinIcon, ClockIcon, WhatsAppIcon } from "@/components/icons";
import { getSettings, telHref, waHref } from "@/lib/site";
import { CopyrightYear } from "./CopyrightYear";

export async function Footer() {
  const s = await getSettings();
  return (
    <footer className="relative overflow-hidden bg-ink-950 text-ink-300">
      <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[48rem] max-w-full -translate-x-1/2 rounded-full bg-gold-500/10 blur-3xl" />
      <div className="container-x relative grid gap-10 py-16 md:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-1">
          <Link href="/" aria-label="Cars By Rajat — Home" className="inline-block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/logo.webp" alt="Cars By Rajat — Trusted Cars" width={200} height={125} loading="lazy" className="h-auto w-44" />
          </Link>
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-ink-300">
            Handpicked, inspected pre-owned cars in Nagpur. Buy, sell or exchange with complete transparency.
          </p>
          {s.instagram && (
            <a
              href={s.instagram}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-white transition hover:border-gold-400 hover:text-gold-300"
            >
              <InstagramIcon size={18} /> @carsbyrajat
            </a>
          )}
        </div>

        <div>
          <h2 className="font-display text-sm font-semibold uppercase tracking-widest text-white">Explore</h2>
          <ul className="mt-5 space-y-3 text-sm">
            <li><Link className="hover:text-gold-300" href="/cars">Buy Used Cars</Link></li>
            <li><Link className="hover:text-gold-300" href="/sell-your-car">Sell Your Car</Link></li>
            <li><Link className="hover:text-gold-300" href="/about">About Us</Link></li>
            <li><Link className="hover:text-gold-300" href="/contact">Contact</Link></li>
          </ul>
        </div>

        <div>
          <h2 className="font-display text-sm font-semibold uppercase tracking-widest text-white">Get in touch</h2>
          <ul className="mt-5 space-y-4 text-sm">
            <li>
              <a href={telHref(s.phone)} className="flex items-start gap-3 hover:text-gold-300">
                <PhoneIcon size={18} className="mt-0.5 shrink-0 text-gold-400" /> {s.phone}
              </a>
            </li>
            <li>
              <a href={waHref(s.whatsapp, "Hi Cars By Rajat, I'm interested in a car.")} target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 hover:text-gold-300">
                <WhatsAppIcon size={18} className="mt-0.5 shrink-0 text-gold-400" /> WhatsApp us
              </a>
            </li>
            {s.email && (
              <li>
                <a href={`mailto:${s.email}`} className="flex items-start gap-3 break-all hover:text-gold-300">
                  <MailIcon size={18} className="mt-0.5 shrink-0 text-gold-400" /> {s.email}
                </a>
              </li>
            )}
            <li>
              <a href={s.mapUrl || "#"} target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 hover:text-gold-300">
                <PinIcon size={18} className="mt-0.5 shrink-0 text-gold-400" /> {s.address}
              </a>
            </li>
            {s.hours && (
              <li className="flex items-start gap-3">
                <ClockIcon size={18} className="mt-0.5 shrink-0 text-gold-400" /> {s.hours}
              </li>
            )}
          </ul>
        </div>

        <div>
          <h2 className="font-display text-sm font-semibold uppercase tracking-widest text-white">Legal</h2>
          <ul className="mt-5 space-y-3 text-sm">
            <li><Link className="hover:text-gold-300" href="/privacy-policy">Privacy Policy</Link></li>
            <li><Link className="hover:text-gold-300" href="/terms">Terms &amp; Conditions</Link></li>
            <li><Link className="hover:text-gold-300" href="/sitemap.xml" prefetch={false}>Sitemap</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col items-center justify-between gap-2 py-6 text-xs text-ink-400 sm:flex-row">
          <p>© <CopyrightYear /> Cars By Rajat. All rights reserved.</p>
          <p>Nagpur, Maharashtra · Pre-owned car dealer</p>
        </div>
      </div>
    </footer>
  );
}
