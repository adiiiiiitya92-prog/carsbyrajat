
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { deleteRequirement, setRequirementStatus } from "@/actions/admin";
import { formatPrice } from "@/lib/format";
import { CalendarIcon, CheckIcon, ExternalIcon, PhoneIcon, TrashIcon, WhatsAppIcon } from "@/components/icons";
import { actionError, afterDelete, usePerms } from "./AdminUser";

export type RequirementItem = {
  id: string; customerName: string; phone: string | null; brand: string; model: string; variant: string | null;
  budgetMax: number | null; yearMin: number | null; fuel: string | null; transmission: string | null; notes: string | null;
  status: string; autoMatched: boolean; createdAt: string; fulfilledAt: string | null;
  matchedCar: { id: string; slug: string; title: string; price: number } | null;
};

const BADGE: Record<string, string> = {
  OPEN: "bg-amber-50 text-amber-800 ring-amber-200",
  FULFILLED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  CANCELLED: "bg-ink-100 text-ink-600 ring-ink-200",
};
const LABEL: Record<string, string> = { OPEN: "Open", FULFILLED: "Done", CANCELLED: "Cancelled" };

const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });

export function RequirementRow({ r }: { r: RequirementItem }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const { can, needsApproval } = usePerms();
  const canEdit = can("requirements", "edit");
  const approval = needsApproval("requirements");
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      try {
        afterDelete(await fn());
        router.refresh();
      } catch (e) {
        alert(actionError(e));
      }
    });

  const wanted = [r.brand, r.model, r.variant].filter(Boolean).join(" ");
  const specs = [
    r.budgetMax && `Up to ${formatPrice(r.budgetMax)}`,
    r.yearMin && `${r.yearMin} or newer`,
    r.fuel,
    r.transmission,
  ].filter(Boolean);
  const wa = r.phone
    ? `https://wa.me/91${r.phone}?text=${encodeURIComponent(
        r.matchedCar
          ? `Hi ${r.customerName}, good news from Cars By Rajat! The ${r.matchedCar.title} you were looking for is now available.`
          : `Hi ${r.customerName}, this is Cars By Rajat regarding the ${wanted} you are looking for.`
      )}`
    : null;
  const followHref = `/admin/follow-ups?${new URLSearchParams({ name: r.customerName, phone: r.phone ?? "", topic: `Looking for ${wanted}` })}`;

  return (
    <li className={`grid gap-4 px-5 py-4 lg:grid-cols-[1fr_auto] lg:items-center ${pending ? "opacity-60" : ""}`}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display text-base font-bold text-ink-900">{wanted}</span>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${BADGE[r.status]}`}>{LABEL[r.status]}</span>
          {r.status === "FULFILLED" && r.autoMatched && (
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 ring-1 ring-inset ring-blue-200">Auto-matched</span>
          )}
        </div>
        <p className="mt-1 text-sm text-ink-600">
          <span className="font-semibold text-ink-900">{r.customerName}</span>
          {r.phone && <> · +91 {r.phone}</>} · added {day(r.createdAt)}
        </p>
        {specs.length > 0 && <p className="mt-1 text-xs text-ink-500">{specs.join(" · ")}</p>}
        {r.notes && <p className="mt-2 whitespace-pre-line rounded-lg bg-ink-50 px-3 py-2 text-sm text-ink-700">{r.notes}</p>}
        {r.matchedCar && (
          <Link
            href={`/admin/cars/${r.matchedCar.id}`}
            className="mt-2 inline-flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100"
          >
            <CheckIcon size={15} /> Matched: {r.matchedCar.title} · {formatPrice(r.matchedCar.price)} <ExternalIcon size={13} />
          </Link>
        )}
        {r.status === "FULFILLED" && !r.matchedCar && r.fulfilledAt && (
          <p className="mt-2 text-xs text-emerald-700">Marked done on {day(r.fulfilledAt)}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 lg:justify-end">
        {r.phone && (
          <>
            <a href={`tel:+91${r.phone}`} className="btn-outline !px-3 !py-2" aria-label={`Call ${r.customerName}`}><PhoneIcon size={16} /></a>
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-wa !px-3 !py-2" aria-label="WhatsApp"><WhatsAppIcon size={16} /></a>}
            <Link href={followHref} className="btn-outline !px-3 !py-2" title="Schedule a follow-up" aria-label="Schedule a follow-up"><CalendarIcon size={16} /></Link>
          </>
        )}
        {!canEdit ? null : r.status === "OPEN" ? (
          <>
            <button type="button" disabled={pending} onClick={() => run(() => setRequirementStatus(r.id, "FULFILLED"))} className="btn-dark !py-2">
              <CheckIcon size={16} /> Mark done
            </button>
            <button type="button" disabled={pending} onClick={() => run(() => setRequirementStatus(r.id, "CANCELLED"))} className="btn-outline !py-2">
              Cancel
            </button>
          </>
        ) : (
          <button type="button" disabled={pending} onClick={() => run(() => setRequirementStatus(r.id, "OPEN"))} className="btn-outline !py-2">
            Reopen
          </button>
        )}
        {can("requirements", "delete") && (
          <button
            type="button"
            disabled={pending}
            onClick={() => confirm(approval ? "Send a request to delete this requirement? An admin must approve it." : "Delete this requirement permanently?") && run(() => deleteRequirement(r.id))}
            className="btn-outline !px-3 !py-2 text-red-600 hover:!border-red-600"
            aria-label={approval ? "Request delete" : "Delete requirement"}
            title={approval ? "Request delete (admin approves)" : "Delete"}
          >
            <TrashIcon size={16} />
          </button>
        )}
      </div>
    </li>
  );
}
