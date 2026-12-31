import { useEffect, useRef, useState } from "react";
import { CloseIcon, ShareIcon, WhatsAppIcon } from "@/components/icons";
import { recordCarShare } from "@/actions/enquiry";
import { cleanMobile, isMobile } from "@/lib/phone";

const STORE_KEY = "cbr_share_phone";

/**
 * Share a car on WhatsApp. The visitor enters their own mobile number first (remembered on this device);
 * it is saved as a "Shared on WhatsApp" lead in the admin panel, then WhatsApp opens to pick a contact.
 */
export function ShareCarWhatsApp({ carId, title, price, url }: { carId: string; title: string; price: string; url: string }) {
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      setPhone(cleanMobile(localStorage.getItem(STORE_KEY)));
    } catch {}
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 50);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const share = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMobile(phone)) {
      setError(phone.length < 10 ? "Enter your 10-digit mobile number" : "Indian mobile numbers start with 6, 7, 8 or 9");
      return;
    }
    try {
      localStorage.setItem(STORE_KEY, phone);
    } catch {}
    // Saved in the background; WhatsApp must open right away inside the tap, or phones block it.
    recordCarShare({ phone, carId, source: location.pathname }).catch(() => {});
    const text = `${title} - ${price}\nCars By Rajat, Nagpur\n${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        aria-label="Share this car on WhatsApp"
        title="Share on WhatsApp"
        className="flex items-center justify-center rounded-full border border-ink-200 bg-white px-3.5 text-ink-800 transition hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700 active:scale-95"
      >
        <ShareIcon size={18} />
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={() => setOpen(false)}>
          <form
            onSubmit={share}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-title"
            className="w-full max-w-sm rounded-t-2xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl"
          >
            <div className="mb-1 flex items-start justify-between gap-3">
              <h2 id="share-title" className="font-display text-lg font-bold text-ink-900">Share on WhatsApp</h2>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="-m-1.5 rounded-full p-1.5 text-ink-400 hover:bg-ink-50 hover:text-ink-900">
                <CloseIcon size={20} />
              </button>
            </div>
            <p className="mb-4 text-sm text-ink-500">Enter your mobile number to share <span className="font-semibold text-ink-800">{title}</span>.</p>

            <label htmlFor="share-phone" className="field-label">Your mobile number</label>
            <div className={`flex items-stretch overflow-hidden rounded-xl border bg-white focus-within:border-ink-900 ${error ? "border-red-400" : "border-ink-200"}`}>
              <span className="flex items-center border-r border-ink-100 bg-ink-50 px-3 text-[16px] font-semibold text-ink-600" aria-hidden>+91</span>
              <input
                ref={inputRef}
                id="share-phone"
                name="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                required
                value={phone}
                onChange={(e) => {
                  setError(null);
                  const digits = e.target.value.replace(/\D/g, "");
                  if (phone.length === 10 && digits.length === 11 && (digits.startsWith(phone) || digits.endsWith(phone))) return;
                  setPhone(cleanMobile(e.target.value));
                }}
                placeholder="9876543210"
                aria-invalid={!!error}
                className="min-w-0 flex-1 bg-transparent px-3 py-3 text-[16px] tracking-wide text-ink-900 outline-none placeholder:text-ink-300"
              />
            </div>
            {error && <p className="field-error">{error}</p>}

            <button type="submit" className="btn-wa mt-4 w-full !py-3">
              <WhatsAppIcon size={18} /> Share on WhatsApp
            </button>
            <p className="mt-2 text-center text-[11px] text-ink-400">We may call you about this car. We never share your number.</p>
          </form>
        </div>
      )}
    </>
  );
}
