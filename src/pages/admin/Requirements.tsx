import { useSearchParams } from "react-router";
import { useLoader } from "@/lib/loader";
import { Meta } from "@/components/Meta";
import { PageLoading } from "@/components/PageBoundary";
import Link from "next/link";
import { carTitle } from "@/lib/format";
import { PageHeader, Panel, EmptyState } from "@/components/admin/ui";
import { usePerms } from "@/components/admin/AdminUser";
import { RequirementForm } from "@/components/admin/RequirementForm";
import { RequirementRow } from "@/components/admin/RequirementRow";
import { SearchIcon } from "@/components/icons";

const TABS = [
  { value: "OPEN", label: "Open" },
  { value: "FULFILLED", label: "Done" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "ALL", label: "All" },
] as const;

export default function RequirementsPage() {
  const [params] = useSearchParams();
  const sp = Object.fromEntries(params) as Record<string, string | undefined>;
  const data = useLoader("adminRequirements", sp);
  const canCreate = usePerms().can("requirements", "create");
  if (!data) return <PageLoading />;
  const { tab, q, items, counts, stock } = data;
  const countOf = (s: string) => (s === "ALL" ? counts.reduce((a, c) => a + c._count._all, 0) : counts.find((c) => c.status === s)?._count._all ?? 0);
  const href = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ status: tab === "OPEN" ? undefined : tab, q, ...patch })) if (v) p.set(k, v);
    return `/admin/requirements${p.size ? `?${p}` : ""}`;
  };

  return (
    <>
      <Meta admin title="Requirements" />
      <PageHeader title="Requirements" subtitle="Cars your customers are asking for. Done automatically when a matching car is added to stock." />

      {canCreate && <RequirementForm
        brands={[...new Set(stock.map((s) => s.brand))]}
        models={[...new Set(stock.map((s) => s.model))]}
        prefill={sp.name ? { name: sp.name.slice(0, 80), phone: (sp.phone || "").slice(0, 14) } : undefined}
      />}

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {TABS.map((t) => (
            <Link
              key={t.value}
              href={href({ status: t.value === "OPEN" ? undefined : t.value })}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${tab === t.value ? "bg-ink-900 text-white" : "bg-white text-ink-600 ring-1 ring-ink-200 hover:ring-ink-400"}`}
            >
              {t.label} <span className="opacity-60">{countOf(t.value)}</span>
            </Link>
          ))}
        </div>
        <form className="relative w-full lg:w-72" action="/admin/requirements">
          {tab !== "OPEN" && <input type="hidden" name="status" value={tab} />}
          <label htmlFor="rq-q" className="sr-only">Search requirements</label>
          <input id="rq-q" name="q" defaultValue={q} placeholder="Search name, brand, model…" className="field !py-2.5 !pl-10" />
          <SearchIcon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
        </form>
      </div>

      <Panel>
        {items.length === 0 ? (
          <EmptyState
            title={q ? "No requirements match" : tab === "OPEN" ? "No open requirements" : "Nothing here yet"}
            text={q ? "Try a different search." : "When a customer asks for a car you don't have, add it above."}
          />
        ) : (
          <ul className="divide-y divide-ink-100">
            {items.map((r) => (
              <RequirementRow
                key={r.id}
                r={{
                  id: r.id, customerName: r.customerName, phone: r.phone, brand: r.brand, model: r.model, variant: r.variant,
                  budgetMax: r.budgetMax, yearMin: r.yearMin, fuel: r.fuel, transmission: r.transmission, notes: r.notes,
                  status: r.status, autoMatched: r.autoMatched, createdAt: r.createdAt.toISOString(),
                  fulfilledAt: r.fulfilledAt?.toISOString() ?? null,
                  matchedCar: r.matchedCar ? { id: r.matchedCar.id, slug: r.matchedCar.slug, title: carTitle(r.matchedCar), price: r.matchedCar.price } : null,
                }}
              />
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
