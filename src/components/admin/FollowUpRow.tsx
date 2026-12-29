
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { completeFollowUp, deleteFollowUp, rescheduleFollowUp } from "@/actions/admin";
import { CheckIcon, ClockIcon, InboxIcon, PhoneIcon, TrashIcon, WhatsAppIcon } from "@/components/icons";
import { QUICK, fmtDue, toLocalInput } from "./followUpTime";
import { actionError, afterDelete, usePerms } from "./AdminUser";

export type FollowUpItem = {
  id: string; name: string; phone: string; topic: string | null; notes: string | null;
  dueAt: string; status: string; doneAt: string | null; enquiryId: string | null;
  bucket: "overdue" | "today" | "upcoming" | "done";
};

const TONE = {
  overdue: "bg-red-50 text-red-700 ring-red-200",
  today: "bg-amber-50 text-amber-800 ring-amber-200",
  upcoming: "bg-blue-50 text-blue-700 ring-blue-200",
  done: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};

export function FollowUpRow({ f }: { f: FollowUpItem }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [panel, setPanel] = useState<null | "done" | "move">(null);
  const [outcome, setOutcome] = useState("");
  const [next, setNext] = useState("");
  const [moveTo, setMoveTo] = useState("");
  const { can, needsApproval } = usePerms();
  const canEdit = can("followUps", "edit");
  const approval = needsApproval("followUps");

  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      try {
        afterDelete(await fn());
        setPanel(null);
        setOutcome("");
        setNext("");
        router.refresh();
      } catch (e) {
        alert(actionError(e));
      }
    });

  const iso = (local: string) => (local ? new Date(local).toISOString() : undefined);
  const wa = `https://wa.me/91${f.phone}?text=${encodeURIComponent(`Hi ${f.name}, this is Cars By Rajat${f.topic ? ` regarding ${f.topic}` : ""}.`)}`;
  const chip = (active: boolean) =>
    `rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition ${active ? "bg-ink-900 text-white ring-ink-900" : "bg-white text-ink-600 ring-ink-200 hover:ring-ink-500"}`;

  return (
    <li className={`px-5 py-4 ${pending ? "opacity-60" : ""}`}>
      <div className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-ink-900">{f.name}</span>
            <span className="text-sm text-ink-500">+91 {f.phone}</span>
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${TONE[f.bucket]}`}>
              <ClockIcon size={12} />
              {f.bucket === "done" && f.doneAt ? `Done ${fmtDue(f.doneAt)}` : `${f.bucket === "overdue" ? "Overdue · " : ""}${fmtDue(f.dueAt)}`}
            </span>
          </div>
          {f.topic && <p className="mt-1 text-sm font-medium text-ink-700">{f.topic}</p>}
          {f.notes && <p className="mt-1.5 whitespace-pre-line rounded-lg bg-ink-50 px-3 py-2 text-sm text-ink-600">{f.notes}</p>}
          {f.enquiryId && (
            <a href={`/admin/leads?q=${f.phone}`} className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-ink-500 hover:text-ink-900">
              <InboxIcon size={13} /> View enquiry
            </a>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          <a href={`tel:+91${f.phone}`} className="btn-outline !px-3 !py-2" aria-label={`Call ${f.name}`}><PhoneIcon size={16} /></a>
          <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-wa !px-3 !py-2" aria-label="WhatsApp"><WhatsAppIcon size={16} /></a>
          {!canEdit ? null : f.status === "PENDING" ? (
            <>
              <button type="button" disabled={pending} onClick={() => setPanel(panel === "done" ? null : "done")} className="btn-dark !py-2">
                <CheckIcon size={16} /> Done
              </button>
              <button type="button" disabled={pending} onClick={() => { setPanel(panel === "move" ? null : "move"); setMoveTo(toLocalInput(new Date(f.dueAt))); }} className="btn-outline !py-2">
                Reschedule
              </button>
            </>
          ) : (
            <button type="button" disabled={pending} onClick={() => { setPanel(panel === "move" ? null : "move"); setMoveTo(toLocalInput(QUICK[1].get())); }} className="btn-outline !py-2">
              Reopen
            </button>
          )}
          {can("followUps", "delete") && (
            <button
              type="button"
              disabled={pending}
              onClick={() => confirm(approval ? "Send a request to delete this follow-up? An admin must approve it." : "Delete this follow-up?") && run(() => deleteFollowUp(f.id))}
              className="btn-outline !px-3 !py-2 text-red-600 hover:!border-red-600"
              aria-label={approval ? "Request delete" : "Delete follow-up"}
              title={approval ? "Request delete (admin approves)" : "Delete"}
            >
              <TrashIcon size={16} />
            </button>
          )}
        </div>
      </div>

      {panel === "done" && (
        <div className="mt-3 rounded-xl border border-ink-100 bg-ink-50/70 p-4">
          <label htmlFor={`out-${f.id}`} className="field-label">What happened on the call?</label>
          <textarea
            id={`out-${f.id}`}
            rows={2}
            maxLength={1000}
            value={outcome}
            onChange={(e) => setOutcome(e.target.value)}
            className="field !py-2.5 text-sm"
            placeholder="e.g. Coming for test drive on Sunday, wants 2 lakh down payment…"
          />
          <p className="field-label mt-3">Next follow-up</p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setNext("")} className={chip(next === "")}>No more</button>
            {QUICK.map((q) => (
              <button key={q.label} type="button" onClick={() => setNext(toLocalInput(q.get()))} className={chip(next === toLocalInput(q.get()))}>
                {q.label}
              </button>
            ))}
            <input type="datetime-local" aria-label="Custom next follow-up" value={next} onChange={(e) => setNext(e.target.value)} className="field !w-auto !py-1.5 text-sm" />
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <button type="button" onClick={() => setPanel(null)} className="btn-outline !py-2">Cancel</button>
            <button type="button" disabled={pending} onClick={() => run(() => completeFollowUp(f.id, { notes: outcome, nextDueAt: iso(next) }))} className="btn-brand !py-2">
              {next ? "Save & schedule next" : "Mark done"}
            </button>
          </div>
        </div>
      )}

      {panel === "move" && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-ink-100 bg-ink-50/70 p-4">
          <span className="text-sm font-medium text-ink-700">Move to</span>
          {QUICK.map((q) => (
            <button key={q.label} type="button" onClick={() => setMoveTo(toLocalInput(q.get()))} className={chip(moveTo === toLocalInput(q.get()))}>
              {q.label}
            </button>
          ))}
          <input type="datetime-local" aria-label="New follow-up time" value={moveTo} onChange={(e) => setMoveTo(e.target.value)} className="field !w-auto !py-1.5 text-sm" />
          <span className="flex flex-1 justify-end gap-2">
            <button type="button" onClick={() => setPanel(null)} className="btn-outline !py-2">Cancel</button>
            <button type="button" disabled={pending || !moveTo} onClick={() => run(() => rescheduleFollowUp(f.id, iso(moveTo)!))} className="btn-dark !py-2">Save</button>
          </span>
        </div>
      )}
    </li>
  );
}
