import { PhoneIcon, WhatsAppIcon } from "@/components/icons";

/** Sticky call / WhatsApp bar for mobile; floating WhatsApp button on desktop. */
export function MobileActionBar({ tel, wa, hideBar }: { tel: string; wa: string; hideBar?: boolean }) {
  return (
    <>
      <div className={`fixed inset-x-0 bottom-0 z-30 grid-cols-2 ${hideBar ? "hidden" : "grid"} gap-2 border-t border-ink-100 bg-white/95 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden`}>
        <a href={tel} className="btn-dark !py-3.5">
          <PhoneIcon size={18} /> Call Now
        </a>
        <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-wa !py-3.5">
          <WhatsAppIcon size={18} /> WhatsApp
        </a>
      </div>
      <a
        href={wa}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with us on WhatsApp"
        className="fixed bottom-6 right-6 z-30 hidden h-14 w-14 items-center justify-center rounded-full bg-[#1faa53] text-white shadow-lift transition hover:scale-105 lg:flex"
      >
        <WhatsAppIcon size={28} />
      </a>
    </>
  );
}
