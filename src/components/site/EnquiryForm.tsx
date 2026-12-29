
import { formAction } from "@/lib/action";
import { startTransition, useActionState, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { submitEnquiry, type EnquiryState } from "@/actions/enquiry";
import { CheckIcon, WhatsAppIcon, AlertIcon } from "@/components/icons";
import { formatPrice } from "@/lib/format";
import { track } from "./ConsentAndAnalytics";

type Option = { id: string; label: string; price: number; brand: string };

export function EnquiryForm({
  options = [],
  defaultCarId,
  lockedCar,
  whatsapp,
  type = "BUY",
  compact = false,
  dense = false,
}: {
  options?: Option[];
  defaultCarId?: string;
  lockedCar?: { id: string; label: string };
  whatsapp: string;
  type?: "BUY" | "SELL" | "CONTACT";
  compact?: boolean;
  /** One-row name + mobile, for tight spaces like the car page. */
  dense?: boolean;
}) {
  const [state, action, pending] = useActionState<EnquiryState | null, FormData>(
    formAction<EnquiryState | null, [FormData]>(submitEnquiry, () => ({ ok: false, message: "Could not send. Please call or WhatsApp us directly." })),
    null
  );
  const [startedAt, setStartedAt] = useState(0);
  const pathname = usePathname();
  const formRef = useRef<HTMLFormElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);

  useEffect(() => setStartedAt(Date.now()), []);
  useEffect(() => {
    if (state) statusRef.current?.focus();
    if (state?.ok) {
      track("generate_lead", { lead_type: type });
      formRef.current?.reset();
    }
  }, [state, type]);

  const grouped = useMemo(() => {
    const m = new Map<string, Option[]>();
    for (const o of options) {
      const brand = o.brand || "Other";
      if (!m.has(brand)) m.set(brand, []);
      m.get(brand)!.push(o);
    }
    return [...m.entries()];
  }, [options]);

  const err = state?.fieldErrors || {};

  if (state?.ok) {
    const waText =
      type === "SELL"
        ? "Hi Cars By Rajat, I just submitted my car details to sell. Please share the best price."
        : `Hi Cars By Rajat, I just sent an enquiry${state.carLabel ? ` for the ${state.carLabel}` : ""}. Please share more details.`;
    return (
      <div ref={statusRef} tabIndex={-1} role="status" className={`rounded-2xl border border-emerald-200 bg-emerald-50 text-center outline-none ${dense ? "p-4" : "p-6"}`}>
        <div className={`mx-auto flex items-center justify-center rounded-full bg-emerald-500 text-white ${dense ? "h-10 w-10" : "h-14 w-14"}`}>
          <CheckIcon size={dense ? 20 : 28} />
        </div>
        <h3 className={`font-display font-bold text-ink-900 ${dense ? "mt-2 text-base" : "mt-4 text-xl"}`}>Enquiry sent!</h3>
        <p className="mt-2 text-sm text-ink-600">{state.message}</p>
        <a
          href={`https://wa.me/${whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(waText)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-wa mt-5"
        >
          <WhatsAppIcon size={18} /> Continue on WhatsApp
        </a>
        <button type="button" onClick={() => location.reload()} className="mt-3 block w-full text-sm font-semibold text-ink-500 underline">
          Send another enquiry
        </button>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => action(fd)); }} noValidate className={dense ? "space-y-2.5" : "space-y-4"} aria-describedby="enquiry-status">
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="_t" value={startedAt} />
      <input type="hidden" name="source" value={pathname} />
      {/* honeypot — hidden from humans */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {type === "BUY" &&
        (lockedCar ? (
          dense ? (
            <input type="hidden" name="carId" value={lockedCar.id} />
          ) : (
          <div className="rounded-xl bg-ink-50 px-4 py-3 text-sm">
            <span className="text-ink-500">Enquiring about</span>
            <p className="font-semibold text-ink-900">{lockedCar.label}</p>
            <input type="hidden" name="carId" value={lockedCar.id} />
          </div>
          )
        ) : (
          <div>
            <label htmlFor="carId" className="field-label">Which car are you interested in?</label>
            <select id="carId" name="carId" defaultValue={defaultCarId || ""} className="field">
              <option value="">Not sure yet — help me choose</option>
              {grouped.map(([brand, list]) => (
                <optgroup key={brand} label={brand}>
                  {list.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label} — {formatPrice(o.price)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        ))}

      <div className={dense ? "grid grid-cols-2 gap-2" : compact ? "grid gap-4" : "grid gap-4 sm:grid-cols-2"}>
        <div>
          <label htmlFor="name" className={dense ? "sr-only" : "field-label"}>Your name <span className="text-red-600">*</span></label>
          <input id="name" name="name" required minLength={2} maxLength={80} autoComplete="name" className={dense ? "field !px-3 !py-2.5 text-sm" : "field"} placeholder={dense ? "Your name" : "Full name"} aria-invalid={!!err.name} aria-describedby={err.name ? "name-err" : undefined} />
          {err.name && <p id="name-err" className="field-error">{err.name}</p>}
        </div>
        <div>
          <label htmlFor="phone" className={dense ? "sr-only" : "field-label"}>Mobile number <span className="text-red-600">*</span></label>
          <input id="phone" name="phone" type="tel" inputMode="numeric" required maxLength={16} autoComplete="tel" className={dense ? "field !px-3 !py-2.5 text-sm" : "field"} placeholder="10-digit mobile" aria-invalid={!!err.phone} aria-describedby={err.phone ? "phone-err" : undefined} />
          {err.phone && <p id="phone-err" className="field-error">{err.phone}</p>}
        </div>
      </div>

      {type === "SELL" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sellBrand" className="field-label">Car brand</label>
            <input id="sellBrand" name="sellBrand" maxLength={40} className="field" placeholder="e.g. Hyundai" />
          </div>
          <div>
            <label htmlFor="sellModel" className="field-label">Model &amp; variant</label>
            <input id="sellModel" name="sellModel" maxLength={60} className="field" placeholder="e.g. Creta SX" />
          </div>
          <div>
            <label htmlFor="sellYear" className="field-label">Year</label>
            <input id="sellYear" name="sellYear" type="number" inputMode="numeric" min={1990} max={2100} className="field" placeholder="e.g. 2019" />
          </div>
          <div>
            <label htmlFor="sellKm" className="field-label">KM driven</label>
            <input id="sellKm" name="sellKm" type="number" inputMode="numeric" min={0} className="field" placeholder="e.g. 45000" />
          </div>
        </div>
      )}

      {type === "CONTACT" && (
        <div>
          <label htmlFor="email" className="field-label">Email (optional)</label>
          <input id="email" name="email" type="email" maxLength={120} autoComplete="email" className="field" placeholder="you@example.com" aria-invalid={!!err.email} />
          {err.email && <p className="field-error">{err.email}</p>}
        </div>
      )}

      {!compact && !dense && (
        <div>
          <label htmlFor="message" className="field-label">Message (optional)</label>
          <textarea id="message" name="message" rows={3} maxLength={1000} className="field resize-none" placeholder={type === "SELL" ? "Condition, service history, expected price…" : "Budget, preferred time to call, exchange…"} />
        </div>
      )}

      <label className={`flex items-start text-ink-600 ${dense ? "gap-2 text-xs" : "gap-3 text-sm"}`}>
        <input type="checkbox" name="consent" required className="mt-0.5 h-4 w-4 shrink-0 accent-brand-500" aria-invalid={!!err.consent} />
        <span>{dense ? "OK to contact me on call/WhatsApp" : "I agree to be contacted by Cars By Rajat on call/WhatsApp about my enquiry."}</span>
      </label>
      {err.consent && <p className="field-error">{err.consent}</p>}

      <div id="enquiry-status" ref={statusRef} tabIndex={-1} aria-live="polite" className="outline-none">
        {state && !state.ok && (
          <p role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertIcon size={18} className="mt-0.5 shrink-0" /> {state.message}
          </p>
        )}
      </div>

      <button type="submit" disabled={pending} className={`btn-brand w-full ${dense ? "!py-2.5 text-sm" : "!py-4 text-base"}`}>
        {pending ? "Sending…" : dense ? "Get best price / Book test drive" : type === "SELL" ? "Get Best Price" : type === "CONTACT" ? "Send Message" : "Send Enquiry"}
      </button>
      {!dense && <p className="text-center text-xs text-ink-400">We usually respond within 30 minutes during working hours.</p>}
    </form>
  );
}
