import Link from "next/link";
import { InstagramIcon, MailIcon, PhoneIcon, PinIcon, ClockIcon, WhatsAppIcon, ArrowRight } from "@/components/icons";
import { getSettings, telHref, waHref } from "@/lib/site";
import { getBrands } from "@/lib/cars";
import { CopyrightYear } from "./CopyrightYear";
import { FooterWordmark } from "./FooterWordmark";

const FALLBACK_BRANDS = ["Maruti Suzuki", "Hyundai", "Tata", "Mahindra", "Toyota"];

function ContactRow({ icon: Icon, children, href, ext }: { icon: typeof PhoneIcon; children: React.ReactNode; href?: string; ext?: boolean }) {
  const inner = (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white transition group-hover:border-brand-500 group-hover:bg-brand-500 group-hover:text-ink-950">
        <Icon size={18} />
      </span>
      <span className="pt-2.5 leading-relaxed">{children}</span>
    </>
  );
  const cls = "group flex items-start gap-4 text-ink-200 transition hover:text-white";
  return href ? (
    <a href={href} className={cls} {...(ext ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{inner}</a>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

export async function Footer() {
  const [s, brands] = await Promise.all([getSettings(), getBrands().catch(() => [])]);
  const brandList = brands.length ? brands.slice(0, 6).map((b) => b.brand) : FALLBACK_BRANDS;
  const linkCls = "text-ink-300 transition hover:text-white hover:translate-x-0.5 inline-block";

  return (
    <footer className="relative overflow-hidden bg-[#050507] text-ink-300">
      {/* ambient light */}
      <div aria-hidden className="pointer-events-none absolute -top-48 right-0 h-[28rem] w-[40rem] max-w-full rounded-full bg-brand-500/[0.08] blur-[120px]" />
      <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-500/50 to-transparent" />

      {/* CTA strip */}
      <div className="container-x relative">
        <div className="flex flex-col items-start justify-between gap-6 border-b border-white/[0.07] py-12 md:flex-row md:items-center">
          <div>
            <p className="font-display text-2xl font-bold text-white sm:text-3xl">Ready for your next car?</p>
            <p className="mt-1 text-ink-400">Talk to us — we usually reply within minutes.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a href={waHref(s.whatsapp, "Hi Cars By Rajat, I'm interested in a car.")} target="_blank" rel="noopener noreferrer" className="btn-brand !px-6 !py-3.5">
              <WhatsAppIcon size={18} /> WhatsApp us
            </a>
            <Link href="/cars" className="btn-ghost-light !px-6 !py-3.5">
              Browse cars <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </div>

      <div className="container-x relative grid gap-12 py-16 lg:grid-cols-12">
        {/* Brand block */}
        <div className="lg:col-span-5">
          <Link href="/" aria-label="Cars By Rajat — Home" className="inline-block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/logo.webp" alt="Cars By Rajat — Trusted Cars" width={220} height={137} loading="lazy" className="logo-glow h-auto w-44" />
          </Link>
          <p className="mt-8 inline-block border-l-2 border-brand-500 bg-white/[0.06] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.22em] text-white">
            Premium pre-owned cars · Nagpur
          </p>
          <p className="mt-6 max-w-md font-display text-xl font-semibold leading-snug text-white sm:text-2xl">
            Trust, quality and transparency — handpicked pre-owned cars for buyers who expect more.
          </p>
          <p className="mt-4 max-w-md leading-relaxed text-ink-400">
            Cars By Rajat is a trusted pre-owned car dealer in Nagpur offering inspected cars, honest pricing, easy finance and
            complete paperwork — from first enquiry to final delivery.
          </p>
          {s.instagram && (
            <a
              href={s.instagram}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-7 inline-flex items-center gap-2.5 rounded-full border border-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:border-brand-500 hover:text-brand-400"
            >
              <InstagramIcon size={18} /> @carsbyrajat · {s.instagramFollowers || "102K+"} followers
            </a>
          )}
        </div>

        {/* Link columns */}
        <nav aria-label="Footer" className="grid grid-cols-2 gap-10 sm:grid-cols-3 lg:col-span-4">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-white">Explore</h2>
            <ul className="mt-5 space-y-3.5">
              <li><Link className={linkCls} href="/cars">Buy a Car</Link></li>
              <li><Link className={linkCls} href="/sell-your-car">Sell a Car</Link></li>
              <li><Link className={linkCls} href="/about">About Us</Link></li>
              <li><Link className={linkCls} href="/contact">Contact Us</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-white">Brands</h2>
            <ul className="mt-5 space-y-3.5">
              {brandList.map((b) => (
                <li key={b}><Link className={linkCls} href={`/cars?brand=${encodeURIComponent(b)}`}>{b}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-white">Legal</h2>
            <ul className="mt-5 space-y-3.5">
              <li><Link className={linkCls} href="/privacy-policy">Privacy Policy</Link></li>
              <li><Link className={linkCls} href="/terms">Terms &amp; Conditions</Link></li>
              <li><Link className={linkCls} href="/sitemap.xml" prefetch={false}>Sitemap</Link></li>
            </ul>
          </div>
        </nav>

        {/* Contact */}
        <div className="space-y-5 lg:col-span-3">
          <ContactRow icon={PhoneIcon} href={telHref(s.phone)}>{s.phone}</ContactRow>
          <ContactRow icon={WhatsAppIcon} href={waHref(s.whatsapp, "Hi Cars By Rajat!")} ext>Chat on WhatsApp</ContactRow>
          {s.email && <ContactRow icon={MailIcon} href={`mailto:${s.email}`}><span className="break-all">{s.email}</span></ContactRow>}
          <ContactRow icon={PinIcon} href={s.mapUrl || undefined} ext>{s.address}</ContactRow>
          {s.hours && <ContactRow icon={ClockIcon}>{s.hours}</ContactRow>}
        </div>
      </div>

      {/* Giant wordmark */}
      <div className="relative border-t border-white/[0.06]">
        <div className="mx-auto max-w-[1600px] px-3 pt-10 sm:px-8">
          <FooterWordmark />
        </div>
      </div>

      <div className="relative border-t border-white/[0.06]">
        <div className="container-x flex flex-col items-center justify-between gap-3 py-6 text-sm text-ink-400 sm:flex-row">
          <p>© <CopyrightYear /> Cars By Rajat. All rights reserved.</p>
          <ul className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <li><Link href="/privacy-policy" className="hover:text-white">Privacy Policy</Link></li>
            <li><Link href="/terms" className="hover:text-white">Terms &amp; Conditions</Link></li>
            <li><Link href="/contact" className="hover:text-white">Contact</Link></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
