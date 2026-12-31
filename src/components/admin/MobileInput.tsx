import { useState } from "react";
import { cleanMobile, isMobile } from "@/lib/phone";

/**
 * Mobile number field: a fixed +91 in front and only 10 digits inside (pasted "+91 98765 43210" becomes 9876543210).
 * The number pad opens on iPhone and Android; 16px text so iPhone does not zoom in.
 */
export function MobileInput({
  id,
  name,
  label,
  required,
  defaultValue,
  error,
}: {
  id: string;
  name: string;
  label: string;
  required?: boolean;
  defaultValue?: string | null;
  error?: string;
}) {
  const [value, setValue] = useState(() => cleanMobile(defaultValue));
  const tooShort = value.length > 0 && value.length < 10;
  const wrong = value.length === 10 && !isMobile(value);
  const hint = tooShort ? `${10 - value.length} more digit${value.length === 9 ? "" : "s"}` : wrong ? "Indian mobile numbers start with 6, 7, 8 or 9" : null;

  return (
    <div>
      <label htmlFor={id} className="field-label">{label}</label>
      <div className={`flex items-stretch overflow-hidden rounded-xl border bg-white transition focus-within:border-ink-900 ${error || wrong ? "border-red-400" : "border-ink-200"}`}>
        <span className="flex items-center border-r border-ink-100 bg-ink-50 px-3 text-[16px] font-semibold text-ink-600" aria-hidden>+91</span>
        <input
          id={id}
          name={name}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          pattern="[6-9][0-9]{9}"
          title="10-digit mobile number"
          required={required}
          value={value}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, "");
            // Typing past 10 digits changes nothing (a number starting 91 must not lose its "91").
            if (value.length === 10 && digits.length === 11 && (digits.startsWith(value) || digits.endsWith(value))) return;
            setValue(cleanMobile(e.target.value));
          }}
          placeholder="9876543210"
          aria-invalid={!!error || wrong}
          className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-[16px] tracking-wide text-ink-900 outline-none placeholder:text-ink-300"
        />
      </div>
      {error ? <p className="field-error">{error}</p> : hint ? <p className="mt-1 text-xs text-amber-700">{hint}</p> : null}
    </div>
  );
}
