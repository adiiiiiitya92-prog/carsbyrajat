
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { assignLead, deleteLead, updateLead } from "@/actions/admin";
import { LEAD_STATUSES } from "@/lib/constants";
import Link from "next/link";
import { CalendarIcon, DocIcon, PhoneIcon, WhatsAppIcon, TrashIcon, MailIcon, ExternalIcon } from "@/components/icons";
import { Pill } from "./ui";
import { actionError, afterDelete, usePerms } from "./AdminUser";

type Lead = {
  id: string; type: string; name: string; phone: string; email: string | null; city: string | null; message: string | null;
  carLabel: string | null; carSlug: string | null; sellBrand: string | null; sellModel: string | null; sellYear: number | null;
  sellKm: number | null; status: string; notes: string | null; source: string | null; createdAt: string; assignedToId: string | null;
};

/** Who can be picked, and names for showing who has it. Empty `assignees` = this person cannot reassign. */
export type AssignInfo = { assignees: { id: string; name: string }[]; names: Record<string, string> };

const STATUS_LABEL: Record<string, string> = { NEW: "New", CONTACTED: "Contacted", VISIT: "Visit booked", CLOSED: "Won / Closed", LOST: "Lost" };

export function LeadRow({ lead, defaultOpen, assign }: { lead: Lead; defaultOpen?: boolean; assign?: AssignInfo }) {
  const router = useRouter();
  const { can, needsApproval } = usePerms();
  const canEdit = can("leads", "edit");
  const canDelete = can("leads", "delete");
  const approval = needsApproval("leads");
  const [open, setOpen] = useState(!!defaultOpen);
  const [notes, setNotes] = useState(lead.notes ?? "");
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const created = new Date(lead.createdAt);
  const assignedName = lead.assignedToId ? assign?.names[lead.assignedToId] ?? "Someone" : null;
  const canAssign = canEdit && !!assign?.assignees.length;
  const subject =
    lead.type === "SELL"
      ? `Selling: ${[lead.sellYear, lead.sellBrand, lead.sellModel].filter(Boolean).join(" ") || "car details pending"}${lead.sellKm ? ` · ${lead.sellKm.toLocaleString("en-IN")} km` : ""}`
      : lead.carLabel || (lead.type === "CONTACT" ? "General message" : "Needs help choosing a car");

  const run = (fn: () => Promise<unknown>, after?: () => void) =>
    start(async () => {
      try {
        afterDelete(await fn());
        after?.();
        router.refresh();
      } catch (e) {
        alert(actionError(e));
      }
    });

  const wa = `https://wa.me/91${lead.phone}?text=${encodeURIComponent(
    `Hi ${lead.name}, this is Cars By Rajat regarding your enquiry${lead.carLabel ? ` for the ${lead.carLabel}` : ""}.`
  )}`;

  return (
    <li className={pending ? "opacity-60" : ""}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-ink-50/70">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-bold ${lead.status === "NEW" ? "bg-blue-600 text-white" : "bg-ink-100 text-ink-700"}`}>
          {lead.name.slice(0, 1).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-ink-900">{lead.name}</span>
            <Pill value={lead.type} />
          </span>
          <span className="block truncate text-sm text-ink-500">
            {subject}
            {assignedName && <span className="ml-2 rounded-full bg-ink-100 px-2 py-0.5 text-[11px] font-semibold text-ink-600">→ {assignedName}</span>}
          </span>
        </span>
        <span className="hidden shrink-0 text-right sm:block">
          <Pill value={lead.status} />
          <span className="mt-1 block text-xs text-ink-400">
            {created.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
          </span>
        </span>
      </button>

      {open && (
        <div className="grid gap-5 border-t border-ink-100 bg-ink-50/60 px-5 py-5 lg:grid-cols-[1fr_1fr]">
          <div className="space-y-3 text-sm">
            <div className="flex flex-wrap gap-2">
              <a href={`tel:+91${lead.phone}`} className="btn-dark !py-2"><PhoneIcon size={16} /> +91 {lead.phone}</a>
              <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-wa !py-2"><WhatsAppIcon size={16} /> WhatsApp</a>
              {lead.email && <a href={`mailto:${lead.email}`} className="btn-outline !py-2"><MailIcon size={16} /> Email</a>}
              {can("followUps", "create") && (
                <Link
                  href={`/admin/follow-ups?${new URLSearchParams({ name: lead.name, phone: lead.phone, topic: subject, enquiry: lead.id })}`}
                  className="btn-outline !py-2"
                >
                  <CalendarIcon size={16} /> Follow-up
                </Link>
              )}
              {lead.type !== "SELL" && can("requirements", "create") && (
                <Link href={`/admin/requirements?${new URLSearchParams({ name: lead.name, phone: lead.phone })}`} className="btn-outline !py-2">
                  <DocIcon size={16} /> Requirement
                </Link>
              )}
            </div>
            <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-2">
              <dt className="text-ink-500">Interested in</dt>
              <dd className="font-medium text-ink-900">
                {subject}
                {lead.carSlug && (
                  <a href={`/cars/${lead.carSlug}`} target="_blank" rel="noopener noreferrer" className="ml-2 inline-flex items-center text-ink-500 hover:text-ink-900" aria-label="Open car page">
                    <ExternalIcon size={14} />
                  </a>
                )}
              </dd>
              {lead.city && (<><dt className="text-ink-500">City</dt><dd>{lead.city}</dd></>)}
              {lead.email && (<><dt className="text-ink-500">Email</dt><dd className="break-all">{lead.email}</dd></>)}
              <dt className="text-ink-500">Received</dt>
              <dd>{created.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</dd>
              {lead.source && (<><dt className="text-ink-500">From page</dt><dd className="break-all text-ink-600">{lead.source}</dd></>)}
            </dl>
            {lead.message && (
              <blockquote className="whitespace-pre-line rounded-xl border border-ink-100 bg-white p-3 text-ink-700">{lead.message}</blockquote>
            )}
          </div>
          <div className="space-y-3">
            {canAssign ? (
              <div>
                <label htmlFor={`assign-${lead.id}`} className="field-label">Assigned to</label>
                <select
                  id={`assign-${lead.id}`}
                  disabled={pending}
                  value={lead.assignedToId ?? ""}
                  onChange={(e) => run(() => assignLead(lead.id, e.target.value || null))}
                  className="field !py-2 text-sm"
                  style={{ fontSize: 14 }}
                >
                  <option value="">Nobody yet</option>
                  {lead.assignedToId && !assign!.assignees.some((a) => a.id === lead.assignedToId) && <option value={lead.assignedToId}>{assignedName} (switched off)</option>}
                  {assign!.assignees.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
            ) : (
              assignedName && <p className="text-sm text-ink-600">Assigned to <b>{assignedName}</b></p>
            )}
            <div>
              <span className="field-label">Status</span>
              <div className="flex flex-wrap gap-2">
                {LEAD_STATUSES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={pending || !canEdit}
                    onClick={() => run(() => updateLead(lead.id, { status: s }))}
                    aria-pressed={lead.status === s}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset transition ${lead.status === s ? "bg-ink-900 text-white ring-ink-900" : "bg-white text-ink-600 ring-ink-200 hover:ring-ink-500"}`}
                  >
                    {STATUS_LABEL[s]}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label htmlFor={`notes-${lead.id}`} className="field-label">Internal notes</label>
              <textarea
                id={`notes-${lead.id}`}
                rows={3}
                maxLength={2000}
                value={notes}
                readOnly={!canEdit}
                onChange={(e) => { setNotes(e.target.value); setSaved(false); }}
                className="field !py-2.5 text-sm"
                placeholder="e.g. Called, visiting Saturday 11am, wants exchange…"
              />
              <div className="mt-2 flex items-center justify-between">
                <span className="text-xs text-emerald-700" aria-live="polite">{saved ? "Saved ✓" : ""}</span>
                <span className="flex gap-2">
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => confirm(approval ? "Send a request to delete this enquiry? An admin must approve it." : "Delete this enquiry permanently?") && run(() => deleteLead(lead.id))}
                      className="btn-outline !px-3 !py-2 text-red-600 hover:!border-red-600"
                      aria-label={approval ? "Request delete" : "Delete enquiry"}
                      title={approval ? "Request delete (admin approves)" : "Delete"}
                    >
                      <TrashIcon size={16} />
                    </button>
                  )}
                  {canEdit && (
                    <button type="button" disabled={pending || notes === (lead.notes ?? "")} onClick={() => run(() => updateLead(lead.id, { notes }), () => setSaved(true))} className="btn-dark !py-2">
                      Save notes
                    </button>
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </li>
  );
}
