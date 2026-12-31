
import { asError, formAction } from "@/lib/action";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useState } from "react";
import { MobileInput } from "./MobileInput";
import { createFollowUp, type ActionResult } from "@/actions/admin";
import { CloseIcon, PlusIcon } from "@/components/icons";
import { QUICK, at, toLocalInput } from "./followUpTime";

type Prefill = { name?: string; phone?: string; topic?: string; enquiryId?: string };

export function FollowUpForm({ prefill }: { prefill?: Prefill }) {
  const router = useRouter();
  const [open, setOpen] = useState(!!prefill?.name);
  const [when, setWhen] = useState("");
  const [state, action, pending] = useActionState<ActionResult, FormData>(formAction(createFollowUp, asError), null);
  const err = (k: string) => state?.fieldErrors?.[k];

  // Set after mount: the default time depends on the browser clock.
  useEffect(() => setWhen(toLocalInput(at(1, 11))), []);
  useEffect(() => {
    if (state?.ok) {
      setOpen(false);
      setWhen(toLocalInput(at(1, 11)));
      router.replace("/admin/follow-ups");
      router.refresh();
    }
  }, [state, router]);

  if (!open) {
    return (
      <div className="mb-6">
        {state?.ok && <p className="mb-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 ring-1 ring-emerald-200">{state.message}</p>}
        <button type="button" onClick={() => setOpen(true)} className="btn-dark">
          <PlusIcon size={18} /> Add follow-up
        </button>
      </div>
    );
  }

  const iso = when ? new Date(when).toISOString() : "";

  return (
    // Submitted by hand so the typed values stay when the server sends back an error.
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="mb-6 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-lg font-bold text-ink-900">Schedule a follow-up</h2>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close form" className="rounded-full p-1.5 text-ink-400 hover:bg-ink-50 hover:text-ink-900">
          <CloseIcon size={20} />
        </button>
      </div>
      {state?.error && <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">{state.error}</p>}

      <input type="hidden" name="dueAt" value={iso} />
      <input type="hidden" name="enquiryId" value={prefill?.enquiryId ?? ""} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label htmlFor="fu-name" className="field-label">Client name *</label>
          <input id="fu-name" name="name" required maxLength={80} defaultValue={prefill?.name} className="field !py-2.5" aria-invalid={!!err("name")} />
          {err("name") && <p className="field-error">{err("name")}</p>}
        </div>
        <MobileInput id="fu-phone" name="phone" label="Mobile number *" required defaultValue={prefill?.phone} error={err("phone")} />
        <div>
          <label htmlFor="fu-topic" className="field-label">About</label>
          <input id="fu-topic" name="topic" maxLength={120} defaultValue={prefill?.topic} placeholder="e.g. Test drive for Creta" className="field !py-2.5" />
        </div>
      </div>

      <div className="mt-4">
        <label htmlFor="fu-when" className="field-label">When to follow up *</label>
        <div className="flex flex-wrap items-center gap-2">
          <input id="fu-when" type="datetime-local" required value={when} onChange={(e) => setWhen(e.target.value)} className="field !w-auto !py-2.5" aria-invalid={!!err("dueAt")} />
          {QUICK.map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => setWhen(toLocalInput(q.get()))}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition ${when === toLocalInput(q.get()) ? "bg-ink-900 text-white ring-ink-900" : "bg-white text-ink-600 ring-ink-200 hover:ring-ink-500"}`}
            >
              {q.label}
            </button>
          ))}
        </div>
        {err("dueAt") && <p className="field-error">{err("dueAt")}</p>}
      </div>

      <div className="mt-4">
        <label htmlFor="fu-notes" className="field-label">Notes</label>
        <textarea id="fu-notes" name="notes" rows={2} maxLength={1000} className="field !py-2.5 text-sm" placeholder="e.g. Wants loan details, call after 5 PM…" />
      </div>

      <div className="mt-5 flex justify-end">
        <button type="submit" disabled={pending || !iso} className="btn-brand">{pending ? "Saving…" : "Save follow-up"}</button>
      </div>
    </form>
  );
}
