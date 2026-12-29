import { useLoader } from "@/lib/loader";
import { Meta } from "@/components/Meta";
import { PageLoading } from "@/components/PageBoundary";
import Link from "next/link";
import { carTitle, formatPrice, imageUrl } from "@/lib/format";
import { saveRotation } from "@/actions/admin";
import { PageHeader, Panel } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/ActionForm";
import { ReadOnlyNote, usePerms } from "@/components/admin/AdminUser";
import { OrderList, type PlaceCar } from "@/components/admin/PlacementBoard";

export default function PlacementPage() {
  const data = useLoader("adminPlacement");
  const canEdit = usePerms().can("placement", "edit");
  if (!data) return <PageLoading />;
  const { cars, rot, boosted, oldCount } = data;
  const toPlace = (c: (typeof cars)[number]): PlaceCar => ({
    id: c.id,
    title: carTitle(c),
    price: formatPrice(c.price),
    thumb: c.images[0] ? imageUrl(c.images[0].file, 480) : null,
    status: c.status,
  });
  const rank = (v: number | null) => v ?? Number.MAX_SAFE_INTEGER;
  const featured = cars.filter((c) => c.featured).sort((a, b) => rank(a.featuredRank) - rank(b.featuredRank)).map(toPlace);
  const pinned = cars.filter((c) => c.pinRank !== null).sort((a, b) => a.pinRank! - b.pinRank!).map(toPlace);
  const pool = cars.map(toPlace);

  return (
    <>
      <Meta admin title="Placement" />
      <PageHeader
        title="Placement"
        subtitle="Choose which cars appear first on the website, and in what order."
        action={<Link href="/" target="_blank" className="btn-outline">View website</Link>}
      />
      {!canEdit && <ReadOnlyNote />}

      <div className="grid gap-6 xl:grid-cols-2 [&>*]:min-w-0">
        <Panel title="Home page · Featured cars slider">
          <p className="border-b border-ink-100 px-4 py-3 text-sm text-ink-500 sm:px-5">
            Car #1 shows first. Drag rows (computer) or use ↑ ↓ (phone), then <b>Save order</b>. Removing a car here also un-features it.
          </p>
          <OrderList kind="featured" initial={featured} pool={pool} empty="No featured cars yet. Add one below." />
        </Panel>

        <Panel title="Buy Cars page · Pinned to the top">
          <p className="border-b border-ink-100 px-4 py-3 text-sm text-ink-500 sm:px-5">
            These cars always come first on the Buy Cars list (Recommended sort), in this order. Leave empty to let the list sort itself.
          </p>
          <OrderList kind="pinned" initial={pinned} pool={pool} empty="Nothing pinned. Add a car below to keep it at the top." />
        </Panel>
      </div>

      <Panel title="Weekly rotation of older cars" className="mt-6">
        <div className="grid gap-8 p-4 sm:p-5 lg:grid-cols-2 [&>*]:min-w-0">
          <ActionForm action={saveRotation} submitLabel="Save rotation">
            <p className="text-sm text-ink-600">
              Every Monday, a fresh set of older cars (listed a while ago and still available) is moved to the top of the Buy Cars list and the home page sliders, so they get seen again. Pinned cars stay above them.
            </p>
            <label className="flex items-center gap-3 rounded-xl border border-ink-100 p-4">
              <input type="checkbox" name="enabled" defaultChecked={rot.enabled} className="h-5 w-5 accent-ink-900" />
              <span className="text-sm font-semibold text-ink-900">Rotate older cars to the top automatically</span>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                <span className="field-label">A car counts as &quot;older&quot; after (days)</span>
                <input name="days" type="number" inputMode="numeric" min={7} max={365} defaultValue={rot.days} className="field" required />
              </label>
              <label>
                <span className="field-label">How many to lift each week</span>
                <input name="slots" type="number" inputMode="numeric" min={1} max={12} defaultValue={rot.slots} className="field" required />
              </label>
            </div>
          </ActionForm>

          <div className="rounded-2xl bg-ink-50 p-5">
            <p className="text-sm font-semibold text-ink-900">This week at the top</p>
            <p className="mt-0.5 text-xs text-ink-500">
              {rot.enabled ? `${oldCount} older car${oldCount === 1 ? "" : "s"} in the rotation · changes every Monday` : "Rotation is off"}
            </p>
            {rot.enabled && boosted.length > 0 ? (
              <ol className="mt-4 space-y-2">
                {boosted.map((c, i) => (
                  <li key={c.id} className="flex items-center gap-3 rounded-xl bg-white p-2 text-sm">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-500 text-xs font-bold text-white">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate font-medium text-ink-900">{carTitle(c)}</span>
                    <span className="shrink-0 text-xs text-ink-500">{formatPrice(c.price)}</span>
                  </li>
                ))}
              </ol>
            ) : (
              rot.enabled && <p className="mt-4 text-sm text-ink-500">No available car is older than {rot.days} days yet.</p>
            )}
          </div>
        </div>
      </Panel>
    </>
  );
}
