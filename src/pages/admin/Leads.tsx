import { carTitle } from "@/lib/format";
import { useSearchParams } from "react-router";
import { useLoader } from "@/lib/loader";
import { Meta } from "@/components/Meta";
import { PageLoading } from "@/components/PageBoundary";
import Link from "next/link";
import { apiUrl } from "@/lib/api";
import { LEAD_STATUSES, LEAD_TYPES } from "@/lib/constants";
import { PageHeader, Panel, EmptyState } from "@/components/admin/ui";
import { LeadRow } from "@/components/admin/LeadRow";
import { DownloadIcon, SearchIcon } from "@/components/icons";
import { usePerms } from "@/components/admin/AdminUser";
import { DATE_PRESETS, rangeLabel } from "@/lib/dateRange";

export default function LeadsPage() {
  const [params] = useSearchParams();
  const sp = Object.fromEntries(params) as Record<string, string | undefined>;
  const data = useLoader("adminLeads", sp);
  const canExport = usePerms().can("leads", "export");
  if (!data) return <PageLoading />;
  const { PER, status, type, q, car, page, leads, total, counts, carInfo, names, assignees, ownOnly, date, from, to } = data;
  const carLabel = carInfo ? carTitle(carInfo) : null;
  const countOf = (s?: string) => (s ? counts.find((c) => c.status === s)?._count._all ?? 0 : counts.reduce((a, c) => a + c._count._all, 0));
  const pages = Math.max(1, Math.ceil(total / PER));
  const href = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ status, type, q, car, date, from, to, ...patch })) if (v) p.set(k, String(v));
    return `/admin/leads${p.size ? `?${p}` : ""}`;
  };
  const exportHref = `${apiUrl("/api/admin/leads-export")}?${new URLSearchParams(Object.entries({ status, type, q, car, date, from, to }).filter(([, v]) => v) as [string, string][])}`;
  const custom = !!(from || to);
  const anyDate = !!(date || custom);

  return (
    <>
      <Meta admin title="Enquiries" />
      <PageHeader
        title={carLabel ? `Enquiries for ${carLabel}` : "Enquiries"}
        subtitle={
          carLabel
            ? `${total} enquiries received for this car.`
            : ownOnly
              ? "Enquiries assigned to you. Call back, update the status and keep notes."
              : "Every enquiry from the website. Call back, update the status and keep notes."
        }
        action={
          <span className="flex items-center gap-2">
            {carLabel && <Link href="/admin/leads" className="btn-outline">← All enquiries</Link>}
            {canExport && <a href={exportHref} className="btn-outline"><DownloadIcon size={18} /> Export CSV</a>}
          </span>
        }
      />

      <div className="mb-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2" aria-label="Date">
          <span className="text-xs font-semibold uppercase tracking-wider text-ink-500">Date</span>
          <span className="flex max-w-full gap-2 overflow-x-auto pb-1 scrollbar-none">
            {[{ v: undefined, l: "All dates" }, ...DATE_PRESETS].map((d) => (
              <Link
                key={d.v ?? "all"}
                href={href({ date: d.v, from: undefined, to: undefined, page: undefined })}
                aria-current={(d.v ? date === d.v : !anyDate) ? "true" : undefined}
                className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold ${(d.v ? date === d.v : !anyDate) ? "bg-ink-900 text-white" : "bg-white text-ink-600 ring-1 ring-ink-200 hover:ring-ink-400"}`}
              >
                {d.l}
              </Link>
            ))}
          </span>
          <form action="/admin/leads" className="flex flex-wrap items-center gap-2">
            {status && <input type="hidden" name="status" value={status} />}
            {type && <input type="hidden" name="type" value={type} />}
            {q && <input type="hidden" name="q" value={q} />}
            {car && <input type="hidden" name="car" value={car} />}
            <label className="flex items-center gap-1.5 text-xs text-ink-500">
              From
              <input type="date" name="from" defaultValue={from} key={`f${from}`} className={`h-9 rounded-lg border bg-white px-2 text-xs text-ink-800 ${custom ? "border-ink-900" : "border-ink-200"}`} />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-ink-500">
              To
              <input type="date" name="to" defaultValue={to} key={`t${to}`} className={`h-9 rounded-lg border bg-white px-2 text-xs text-ink-800 ${custom ? "border-ink-900" : "border-ink-200"}`} />
            </label>
            <button type="submit" className="h-9 rounded-lg bg-ink-900 px-3 text-xs font-semibold text-white">Apply</button>
            {custom && <span className="text-xs font-semibold text-ink-700">{rangeLabel(from, to)}</span>}
          </form>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          {[undefined, ...LEAD_STATUSES].map((s) => (
            <Link
              key={s ?? "all"}
              href={href({ status: s, page: undefined })}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${status === s ? "bg-ink-900 text-white" : "bg-white text-ink-600 ring-1 ring-ink-200 hover:ring-ink-400"}`}
            >
              {s ? (s === "VISIT" ? "Visit booked" : s === "CLOSED" ? "Won" : s.charAt(0) + s.slice(1).toLowerCase()) : "All"} <span className="opacity-60">{countOf(s)}</span>
            </Link>
          ))}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="flex gap-2">
            {[undefined, ...LEAD_TYPES].map((t) => (
              <Link key={t ?? "all"} href={href({ type: t, page: undefined })} className={`rounded-lg px-3 py-2 text-xs font-semibold ${type === t ? "bg-brand-200 text-ink-900" : "bg-white text-ink-600 ring-1 ring-ink-200"}`}>
                {t ? (t === "BUY" ? "Buying" : t === "SELL" ? "Selling" : t === "SHARE" ? "Shared" : "Messages") : "All types"}
              </Link>
            ))}
          </div>
          <form action="/admin/leads" className="relative sm:ml-auto sm:w-72">
            {status && <input type="hidden" name="status" value={status} />}
            {type && <input type="hidden" name="type" value={type} />}
            {date && <input type="hidden" name="date" value={date} />}
            {from && <input type="hidden" name="from" value={from} />}
            {to && <input type="hidden" name="to" value={to} />}
            <label htmlFor="lead-q" className="sr-only">Search enquiries</label>
            <input id="lead-q" name="q" defaultValue={q} placeholder="Search name, phone, car…" className="field !py-2.5 !pl-10" />
            <SearchIcon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
          </form>
        </div>
        {car && (
          <p className="text-sm text-ink-600">
            Showing enquiries for one car · <Link href={href({ car: undefined })} className="font-semibold underline">Clear</Link>
          </p>
        )}
      </div>

      <Panel>
        {leads.length ? (
          <ul className="divide-y divide-ink-100">
            {leads.map((l) => (
              <LeadRow
                key={l.id}
                defaultOpen={sp.open === l.id}
                assign={{ assignees: assignees ?? [], names: names ?? {} }}
                lead={{
                  id: l.id, type: l.type, name: l.name, phone: l.phone, email: l.email, city: l.city, message: l.message,
                  carLabel: l.carLabel, carSlug: l.car?.slug ?? null, sellBrand: l.sellBrand, sellModel: l.sellModel, sellYear: l.sellYear,
                  sellKm: l.sellKm, status: l.status, notes: l.notes, source: l.source, createdAt: l.createdAt.toISOString(), assignedToId: l.assignedToId,
                }}
              />
            ))}
          </ul>
        ) : (
          <EmptyState title="No enquiries here" text={q || status || type || anyDate ? "Try a different filter or date." : "Enquiries from the website will appear here."} />
        )}
      </Panel>

      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-6 flex items-center justify-between text-sm">
          <span className="text-ink-500">Page {page} of {pages} · {total} enquiries</span>
          <span className="flex gap-2">
            {page > 1 && <Link href={href({ page: String(page - 1) })} className="btn-outline !py-2">← Prev</Link>}
            {page < pages && <Link href={href({ page: String(page + 1) })} className="btn-outline !py-2">Next →</Link>}
          </span>
        </nav>
      )}
    </>
  );
}
