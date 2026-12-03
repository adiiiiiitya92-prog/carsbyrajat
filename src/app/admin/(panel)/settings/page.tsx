import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/site";
import { saveSettings } from "../../actions";
import { PageHeader, Panel } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/ActionForm";

export const metadata = { title: "Site settings" };

const FIELDS: { key: string; label: string; hint?: string; type?: string; required?: boolean }[] = [
  { key: "phone", label: "Phone number", hint: "Shown on the website and used for the Call button, e.g. +91 83780 70386", required: true },
  { key: "whatsapp", label: "WhatsApp number", hint: "Digits with country code, no spaces, e.g. 918378070386", required: true },
  { key: "email", label: "Email", type: "email", hint: "Leave empty to hide email on the website" },
  { key: "address", label: "Showroom address" },
  { key: "mapUrl", label: "Google Maps link", type: "url", hint: "Share link from Google Maps (https://…)" },
  { key: "hours", label: "Working hours", hint: "e.g. Mon–Sun: 10:00 AM – 8:00 PM. Leave empty to hide." },
  { key: "instagram", label: "Instagram URL", type: "url" },
  { key: "instagramFollowers", label: "Instagram followers (display)", hint: "e.g. 102K+" },
];

export default async function SettingsPage() {
  await requireUser("ADMIN");
  const s = (await getSettings()) as Record<string, string>;
  return (
    <>
      <PageHeader title="Site settings" subtitle="Contact details used across the whole website. Changes go live immediately." />
      <Panel className="max-w-3xl">
        <ActionForm action={saveSettings} submitLabel="Save settings" className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6 [&>button]:sm:col-span-2 [&>button]:justify-self-start [&>p]:sm:col-span-2">
          {FIELDS.map((f) => (
            <div key={f.key} className={f.key === "address" || f.key === "mapUrl" ? "sm:col-span-2" : ""}>
              <label htmlFor={f.key} className="field-label">
                {f.label} {f.required && <span className="text-red-600">*</span>}
              </label>
              <input id={f.key} name={f.key} type={f.type || "text"} defaultValue={s[f.key] ?? ""} required={f.required} maxLength={500} className="field" />
              {f.hint && <p className="mt-1 text-xs text-ink-500">{f.hint}</p>}
            </div>
          ))}
        </ActionForm>
      </Panel>
    </>
  );
}
