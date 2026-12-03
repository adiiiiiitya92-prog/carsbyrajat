"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CloseIcon, MenuIcon, PhoneIcon, WhatsAppIcon } from "@/components/icons";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/cars", label: "Buy Cars" },
  { href: "/sell-your-car", label: "Sell Your Car" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export function Header({ phone, telHref, waHref }: { phone: string; telHref: string; waHref: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  const isHome = pathname === "/";

  return (
    <header
      className={`fixed top-0 inset-x-0 z-40 transition-all duration-300 ${
        scrolled && !open
          ? "border-b border-ink-100/80 bg-white/80 shadow-[0_8px_30px_-20px_rgba(11,13,18,0.35)] backdrop-blur-xl"
          : scrolled
            ? "border-b border-ink-100 bg-white"
            : isHome
              ? "bg-transparent"
              : "bg-white"
      }`}
    >
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-ink-900 focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <div className="container-x flex h-16 items-center justify-between gap-4 lg:h-20">
        <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="Cars By Rajat — Home">
          <span className="logo-shine" style={{ "--logo-src": "url(/images/emblem.webp)" } as React.CSSProperties}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/emblem.webp" alt="" width={88} height={48} className="logo-glow h-10 w-auto lg:h-12" />
          </span>
          <span className="leading-none">
            <span className="block font-display text-[15px] font-extrabold tracking-[0.06em] lg:text-[17px] text-ink-900">CARS BY RAJAT</span>
            <span className="mt-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.3em] text-brand-600">
              <span aria-hidden className="h-px w-3 bg-brand-500" />Trusted Cars
            </span>
          </span>
        </Link>

        <nav aria-label="Main" className="relative isolate hidden items-center gap-1 rounded-full border border-ink-100 bg-white/70 p-1 backdrop-blur-md lg:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={isActive(n.href) ? "page" : undefined}
              className={`relative whitespace-nowrap rounded-full px-3 py-2 text-sm font-semibold transition-colors xl:px-4 ${
                isActive(n.href) ? "text-white" : "text-ink-600 hover:text-ink-900"
              }`}
            >
              {isActive(n.href) && (
                <motion.span
                  layoutId="nav-pill"
                  className="absolute inset-0 -z-10 rounded-full bg-ink-900"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                />
              )}
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <span className="hidden xl:block">
            <a href={telHref} className="btn-outline !py-2.5">
              <PhoneIcon size={16} /> {phone}
            </a>
          </span>
          <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn-brand !py-2.5">
            <WhatsAppIcon size={16} /> WhatsApp
          </a>
        </div>

        <button
          type="button"
          className="-mr-2 inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-900 hover:bg-ink-50 lg:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <CloseIcon size={24} /> : <MenuIcon size={24} />}
        </button>
      </div>

      {/* Mobile drawer */}
      <div
        id="mobile-menu"
        className={`fixed inset-x-0 bottom-0 top-16 z-40 bg-white transition-all duration-300 lg:hidden ${
          open ? "visible opacity-100" : "invisible opacity-0"
        }`}
      >
        <nav aria-label="Mobile" className="container-x flex h-full flex-col overflow-y-auto pb-8 pt-4">
          {NAV.map((n, i) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={isActive(n.href) ? "page" : undefined}
              style={{ transitionDelay: open ? `${i * 40}ms` : "0ms" }}
              className={`flex items-center justify-between border-b border-ink-100 py-4 font-display text-2xl font-bold transition-all duration-300 ${
                open ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
              } ${isActive(n.href) ? "text-brand-600" : "text-ink-900"}`}
            >
              {n.label}
              <span aria-hidden className="text-ink-300">→</span>
            </Link>
          ))}
          <div className="mt-auto grid gap-3 pt-8">
            <a href={telHref} className="btn-dark w-full !py-4 text-base">
              <PhoneIcon size={18} /> Call {phone}
            </a>
            <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn-wa w-full !py-4 text-base">
              <WhatsAppIcon size={18} /> Chat on WhatsApp
            </a>
          </div>
        </nav>
      </div>
    </header>
  );
}
