export const FAQS = [
  {
    q: "Are all cars inspected before sale?",
    a: "Yes. Every car is handpicked and checked for engine, transmission, suspension, electricals, accident history and documents before it is listed.",
  },
  {
    q: "Do you help with RC transfer and insurance?",
    a: "Absolutely. We handle the complete RC transfer paperwork and can help you renew or transfer insurance so you drive home stress-free.",
  },
  {
    q: "Can I get a car loan / finance?",
    a: "Yes, we help arrange car finance through partner banks and NBFCs with quick approval and minimal documentation. EMI figures on the website are indicative.",
  },
  {
    q: "Can I exchange my old car?",
    a: "Yes. Bring your current car for evaluation and we will offer a fair exchange value that is adjusted against your new purchase.",
  },
  {
    q: "Can I take a test drive?",
    a: "Of course. Send an enquiry or call/WhatsApp us to book a test drive at a time that suits you.",
  },
  {
    q: "I want to sell my car. How does it work?",
    a: "Share your car details on our Sell Your Car page. Our team will call you, inspect the car and make an offer — with instant payment and paperwork handled by us.",
  },
];

export function Faq() {
  return (
    <div className="divide-y divide-ink-100 rounded-2xl border border-ink-100 bg-white">
      {FAQS.map((f) => (
        <details key={f.q} className="group p-5 sm:p-6 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-base font-semibold text-ink-900">
            {f.q}
            <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink-50 text-lg text-ink-600 transition group-open:rotate-45 group-open:bg-brand-200">
              +
            </span>
          </summary>
          <p className="mt-3 pr-10 text-sm leading-relaxed text-ink-600">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

export function faqJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}
