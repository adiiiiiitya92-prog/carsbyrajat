
import { asError, formAction } from "@/lib/action";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { MobileInput } from "./MobileInput";
import { createRequirement, type ActionResult } from "@/actions/admin";
import { BRANDS, FUELS, TRANSMISSIONS } from "@/lib/constants";
import { CloseIcon, PlusIcon } from "@/components/icons";

export function RequirementForm({ brands, models, prefill }: { brands: string[]; models: string[]; prefill?: { name?: string; phone?: string } }) {
  const router = useRouter();
  const [open, setOpen] = useState(!!prefill?.name);
  const [state, action, pending] = useActionState<ActionResult, FormData>(formAction(createRequirement, asError), null);
  const formRef = useRef<HTMLFormElement>(null);
  const err = (k: string) => state?.fieldErrors?.[k];

  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
      router.refresh();
    }
  }, [state, router]);

  const allBrands = [...new Set([...brands, ...BRANDS])];

  if (!open) {
    return (
      <div className="mb-6">
        {state?.ok && <p className="mb-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 ring-1 ring-emerald-200">{state.message}</p>}
        <button type="button" onClick={() => setOpen(true)} className="btn-dark">
          <PlusIcon size={18} /> Add requirement
        </button>
      </div>
    );
  }

  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`rq-${name}`} className="field-label">{label}</label>
      <input id={`rq-${name}`} name={name} className="field !py-2.5" aria-invalid={!!err(name)} {...props} />
      {err(name) && <p className="field-error">{err(name)}</p>}
    </div>
  );

  return (
    <form
      ref={formRef}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="mb-6 rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-lg font-bold text-ink-900">New car requirement</h2>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close form" className="rounded-full p-1.5 text-ink-400 hover:bg-ink-50 hover:text-ink-900">
          <CloseIcon size={20} />
        </button>
      </div>

      {state?.error && <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">{state.error}</p>}
      {state?.ok && <p className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 ring-1 ring-emerald-200">{state.message}</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {field("customerName", "Customer name *", { required: true, maxLength: 80, defaultValue: prefill?.name, placeholder: "e.g. Amit Sharma" })}
        <MobileInput key={state?.ok ? `ok${state.id}` : "phone"} id="rq-phone" name="phone" label="Mobile number" defaultValue={prefill?.phone} error={err("phone")} />
        {field("brand", "Brand *", { required: true, list: "rq-brands", maxLength: 40, placeholder: "e.g. Hyundai" })}
        {field("model", "Model *", { required: true, list: "rq-models", maxLength: 60, placeholder: "e.g. Creta" })}
        {field("variant", "Variant (optional)", { maxLength: 60, placeholder: "e.g. SX(O)" })}
        {field("budgetMax", "Max budget (₹)", { inputMode: "numeric", placeholder: "e.g. 1200000" })}
        {field("yearMin", "Year from", { inputMode: "numeric", maxLength: 4, placeholder: "e.g. 2019" })}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="rq-fuel" className="field-label">Fuel</label>
            <select id="rq-fuel" name="fuel" className="field !py-2.5" defaultValue="">
              <option value="">Any</option>
              {FUELS.map((f) => <option key={f}>{f}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="rq-trans" className="field-label">Gearbox</label>
            <select id="rq-trans" name="transmission" className="field !py-2.5" defaultValue="">
              <option value="">Any</option>
              {TRANSMISSIONS.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
        </div>
      </div>
      <div className="mt-4">
        <label htmlFor="rq-notes" className="field-label">Notes</label>
        <textarea id="rq-notes" name="notes" rows={2} maxLength={1000} className="field !py-2.5 text-sm" placeholder="e.g. White colour preferred, needs loan, exchange old Swift…" />
      </div>
      <datalist id="rq-brands">{allBrands.map((b) => <option key={b} value={b} />)}</datalist>
      <datalist id="rq-models">{models.map((m) => <option key={m} value={m} />)}</datalist>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-ink-500">Marked done automatically when a car with the same brand &amp; model spelling is in stock.</p>
        <button type="submit" disabled={pending} className="btn-brand">{pending ? "Saving…" : "Save requirement"}</button>
      </div>
    </form>
  );
}
