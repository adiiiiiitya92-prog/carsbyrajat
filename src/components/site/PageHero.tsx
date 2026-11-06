import Link from "next/link";

export function PageHero({ eyebrow, title, intro, crumb }: { eyebrow: string; title: string; intro?: string; crumb: string }) {
  return (
    <section className="relative overflow-hidden bg-ink-900 text-white">
      <div aria-hidden className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-gold-400/20 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-40 left-10 h-80 w-80 rounded-full bg-royal-500/25 blur-3xl" />
      <div className="container-x relative py-14 sm:py-20">
        <nav aria-label="Breadcrumb" className="text-sm text-ink-300">
          <Link href="/" className="hover:text-white">Home</Link> <span aria-hidden>/</span> <span className="text-white">{crumb}</span>
        </nav>
        <p className="eyebrow mt-6 !text-gold-300 before:!bg-gold-300">{eyebrow}</p>
        <h1 className="mt-3 max-w-3xl font-display text-3xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
        {intro && <p className="mt-4 max-w-2xl text-lg text-ink-300">{intro}</p>}
      </div>
    </section>
  );
}
