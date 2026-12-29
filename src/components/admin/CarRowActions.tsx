
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { deleteCar, setCarStatus, toggleFeatured } from "@/actions/admin";
import { CAR_STATUSES } from "@/lib/constants";
import { EditIcon, ExternalIcon, StarIcon, TrashIcon } from "@/components/icons";
import { actionError, afterDelete, usePerms } from "./AdminUser";

const STATUS_CLS: Record<string, string> = {
  AVAILABLE: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  BOOKED: "bg-amber-50 text-amber-800 ring-amber-200",
  SOLD: "bg-ink-100 text-ink-700 ring-ink-200",
  HIDDEN: "bg-red-50 text-red-700 ring-red-200",
};

export function CarRowActions({
  id, slug, status, featured, mode,
}: { id: string; slug: string; status: string; featured: boolean; mode: "status" | "menu" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const { can, needsApproval } = usePerms();
  const canEdit = can("cars", "edit");
  const canDelete = can("cars", "delete");
  const approval = needsApproval("cars");
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      try {
        afterDelete(await fn());
        router.refresh();
      } catch (e) {
        alert(actionError(e));
      }
    });

  if (mode === "status" && !canEdit) {
    return <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${STATUS_CLS[status]}`}>{status.charAt(0) + status.slice(1).toLowerCase()}</span>;
  }

  if (mode === "status") {
    return (
      <label className="relative inline-block">
        <span className="sr-only">Change status</span>
        <select
          value={status}
          disabled={pending}
          onChange={(e) => run(() => setCarStatus(id, e.target.value))}
          className={`cursor-pointer appearance-none rounded-full py-1 pl-3 pr-7 text-xs font-semibold ring-1 ring-inset focus:outline-none focus:ring-2 focus:ring-brand-400 ${STATUS_CLS[status]}`}
          style={{ fontSize: 12 }}
        >
          {CAR_STATUSES.map((s) => (
            <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>
          ))}
        </select>
        <span aria-hidden className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px]">▼</span>
      </label>
    );
  }

  return (
    <div className={`inline-flex items-center gap-1 ${pending ? "opacity-50" : ""}`}>
      {canEdit && (<>
      <button
        type="button"
        onClick={() => run(() => toggleFeatured(id))}
        title={featured ? "Remove from featured" : "Feature on home page"}
        aria-label={featured ? "Remove from featured" : "Feature on home page"}
        aria-pressed={featured}
        className={`flex h-9 w-9 items-center justify-center rounded-lg hover:bg-ink-100 ${featured ? "text-brand-500" : "text-ink-400"}`}
      >
        <StarIcon size={18} fill={featured ? "currentColor" : "none"} />
      </button>
      <Link href={`/admin/cars/${id}`} title="Edit" aria-label="Edit car" className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-500 hover:bg-ink-100 hover:text-ink-900">
        <EditIcon size={18} />
      </Link>
      </>)}
      {status !== "HIDDEN" && (
        <a href={`/cars/${slug}`} target="_blank" rel="noopener noreferrer" title="View on website" aria-label="View on website" className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-500 hover:bg-ink-100 hover:text-ink-900">
          <ExternalIcon size={18} />
        </a>
      )}
      {canDelete && (
        <button
          type="button"
          title={approval ? "Request delete (admin approves)" : "Delete"}
          aria-label={approval ? "Request delete" : "Delete car"}
          onClick={() => {
            const q = approval
              ? "Send a request to delete this car? It will be deleted only when an admin approves."
              : "Delete this car and all its photos permanently? Tip: mark it as Sold or Hidden instead to keep the record.";
            if (confirm(q)) run(() => deleteCar(id));
          }}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-400 hover:bg-red-50 hover:text-red-600"
        >
          <TrashIcon size={18} />
        </button>
      )}
    </div>
  );
}
