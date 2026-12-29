import { useSearchParams } from "react-router";
import { useLoader } from "@/lib/loader";
import { Meta } from "@/components/Meta";
import { PageLoading } from "@/components/PageBoundary";
import Link from "next/link";
import { carTitle, formatPrice, imageUrl, timeAgo } from "@/lib/format";
import { PageHeader, Panel, Pill, EmptyState } from "@/components/admin/ui";
import { LeadsChart } from "@/components/admin/LeadsChart";
import { ArrowRight, CarIcon, EyeIcon, InboxIcon, RupeeIcon, PlusIcon } from "@/components/icons";
import { LEAD_STATUSES } from "@/lib/constants";
import type { LoaderData } from "@server/loaders";
import { SECTIONS, userCan } from "@/lib/permissions";

const SECTION_HREF: Record<string, string> = {
  cars: "/admin/cars", placement: "/admin/placement", ads: "/admin/ads", leads: "/admin/leads",
  requirements: "/admin/requirements", followUps: "/admin/follow-ups", settings: "/admin/settings", activity: "/admin/activity",
};

const DENIED = "You do not have access to that section. Ask an admin if you need it.";

export default function Dashboard() {
  const [params] = useSearchParams();
  const denied = !!params.get("denied");
  const data = useLoader("adminDashboard");
  if (!data) return <PageLoading />;
  if (data.restricted) return <Welcome user={data.user} denied={denied} />;
  return <FullDashboard data={data} denied={denied} />;
}

/** Staff without dashboard access: a greeting and the sections they can open. */
function Welcome({ user, denied }: { user: LoaderData<"adminDashboard">["user"]; denied: boolean }) {
  const links = SECTIONS.filter((s) => SECTION_HREF[s.key] && userCan(user, s.key, "view"));
  return (
    <>
      <Meta admin title="Admin" />
      {denied && <p role="alert" className="mb-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">{DENIED}</p>}
      <PageHeader title={`Hello, ${user.name.split(" ")[0]}`} subtitle="Choose what you want to work on." />
      {links.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {links.map((s) => (
            <Link key={s.key} href={SECTION_HREF[s.key]} className="group rounded-2xl border border-ink-100 bg-white p-5 shadow-card transition hover:border-brand-300">
              <p className="font-display text-lg font-bold text-ink-900">{s.label}</p>
              <p className="mt-1 text-sm text-ink-500">{s.hint}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-600">Open <ArrowRight size={16} /></span>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState title="No sections yet" text="An admin has not given you access to any section yet." />
      )}
    </>
  );
}

function FullDashboard({ data, denied }: { data: Extract<LoaderData<"adminDashboard">, { restricted: false }>; denied: boolean }) {
  const { user, live, newLeads, leads30, leadsPrev30, soldMonth, soldValue, views, byStatus, recent, topCars, leadDates } = data;
  const now = new Date();

  // bucket enquiries per day (local time)
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (29 - i));
    return { date: d, count: 0 };
  });
  for (const l of leadDates) {
    const d = new Date(l.createdAt);
    d.setHours(0, 0, 0, 0);
    const idx = days.findIndex((x) => x.date.getTime() === d.getTime());
    if (idx >= 0) days[idx].count++;
  }
  const delta = leadsPrev30 ? Math.round(((leads30 - leadsPrev30) / leadsPrev30) * 100) : null;
  const statusCount = Object.fromEntries(byStatus.map((s) => [s.status, s._count._all]));
  const totalLeads = Object.values(statusCount).reduce((a, b) => a + b, 0);

  const hour = now.getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const kpis = [
    { label: "Live cars", value: live, icon: CarIcon, href: "/admin/cars" },
    { label: "New enquiries", value: newLeads, icon: InboxIcon, href: "/admin/leads?status=NEW", hint: newLeads ? "Need a call back" : "All caught up" },
    {
      label: "Enquiries · 30 days",
      value: leads30,
      icon: InboxIcon,
      href: "/admin/leads",
      hint: delta === null ? "—" : `${delta >= 0 ? "▲" : "▼"} ${Math.abs(delta)}% vs previous 30 days`,
    },
    { label: "Sold this month", value: soldMonth, icon: RupeeIcon, href: "/admin/cars?status=SOLD", hint: soldValue._sum.price ? formatPrice(soldValue._sum.price) : "—" },
    { label: "Total car views", value: (views._sum.views ?? 0).toLocaleString("en-IN"), icon: EyeIcon, href: "/admin/cars" },
  ];

  return (
    <>
      <Meta admin title="Dashboard" />
      {denied && <p role="alert" className="mb-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">{DENIED}</p>}
      <PageHeader
        title={`${greet}, ${user.name.split(" ")[0]}`}
        subtitle="Here's what's happening at Cars By Rajat."
        action={userCan(user, "cars", "create") ? <Link href="/admin/cars/new" className="btn-dark"><PlusIcon size={18} /> Add car</Link> : undefined}
      />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {kpis.map((k) => (
          <Link key={k.label} href={k.href} className="group rounded-2xl border border-ink-100 bg-white p-5 shadow-card transition hover:border-brand-300">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">{k.label}</p>
              <k.icon size={18} className="text-ink-300 group-hover:text-brand-500" />
            </div>
            <p className="mt-3 font-display text-3xl font-bold text-ink-900">{k.value}</p>
            {k.hint && <p className="mt-1 truncate text-xs text-ink-500">{k.hint}</p>}
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Panel title="Enquiries per day · last 30 days" className="xl:col-span-2">
          <div className="p-5">
            <LeadsChart days={days} />
          </div>
        </Panel>
        <Panel title="Lead pipeline" action={<Link href="/admin/leads" className="text-sm font-semibold text-ink-600 hover:text-ink-900">Open</Link>}>
          <ul className="space-y-4 p-5">
            {LEAD_STATUSES.map((s) => {
              const c = statusCount[s] ?? 0;
              const pct = totalLeads ? (c / totalLeads) * 100 : 0;
              return (
                <li key={s}>
                  <Link href={`/admin/leads?status=${s}`} className="block">
                    <div className="flex items-center justify-between text-sm">
                      <Pill value={s} />
                      <span className="font-semibold text-ink-900">{c}</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink-100">
                      <div className="h-full rounded-full bg-ink-800" style={{ width: `${pct}%` }} />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel title="Latest enquiries" action={<Link href="/admin/leads" className="inline-flex items-center gap-1 text-sm font-semibold text-ink-600 hover:text-ink-900">View all <ArrowRight size={16} /></Link>}>
          {recent.length ? (
            <ul className="divide-y divide-ink-100">
              {recent.map((l) => (
                <li key={l.id}>
                  <Link href={`/admin/leads?open=${l.id}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-ink-50">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink-100 font-bold text-ink-700">{l.name.slice(0, 1).toUpperCase()}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-ink-900">{l.name}</span>
                      <span className="block truncate text-sm text-ink-500">
                        {l.type === "SELL" ? `Selling ${[l.sellBrand, l.sellModel].filter(Boolean).join(" ") || "a car"}` : l.carLabel || (l.type === "CONTACT" ? "General message" : "Needs help choosing")}
                      </span>
                    </span>
                    <span className="hidden text-right sm:block">
                      <Pill value={l.status} />
                      <span className="mt-1 block text-xs text-ink-400">{timeAgo(l.createdAt)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No enquiries yet" text="New enquiries from the website will appear here instantly." />
          )}
        </Panel>

        <Panel title="Most viewed cars" action={<Link href="/admin/cars" className="inline-flex items-center gap-1 text-sm font-semibold text-ink-600 hover:text-ink-900">All cars <ArrowRight size={16} /></Link>}>
          {topCars.length ? (
            <ul className="divide-y divide-ink-100">
              {topCars.map((c) => (
                <li key={c.id}>
                  <Link href={`/admin/cars/${c.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-ink-50">
                    <span className="h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-ink-100">
                      {c.images[0] && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={imageUrl(c.images[0].file, 480)} alt="" className="h-full w-full object-cover" loading="lazy" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-ink-900">{carTitle(c)}</span>
                      <span className="block text-sm text-ink-500">{formatPrice(c.price)}</span>
                    </span>
                    <span className="text-right text-sm">
                      <span className="block font-semibold text-ink-900">{c.views.toLocaleString("en-IN")} views</span>
                      <span className="block text-xs text-ink-500">{c._count.enquiries} enquiries</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No cars listed" text="Add your first car to start getting enquiries." href="/admin/cars/new" cta="Add a car" />
          )}
        </Panel>
      </div>
    </>
  );
}
