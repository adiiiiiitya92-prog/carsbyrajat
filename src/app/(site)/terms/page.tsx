import type { Metadata } from "next";
import { PageHero } from "@/components/site/PageHero";

export const revalidate = 86400;
export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: "Terms and conditions for using the Cars By Rajat website and services.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <>
      <PageHero crumb="Terms & Conditions" eyebrow="Legal" title="Terms & Conditions" intro="Last updated: November 2026" />
      <article className="container-x max-w-3xl space-y-6 py-14 leading-relaxed text-ink-700 [&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-ink-900 [&_li]:ml-5 [&_li]:list-disc">
        <p>By using this website you agree to the following terms.</p>
        <h2>Listings &amp; prices</h2>
        <ul>
          <li>Vehicle details, photos and prices are provided in good faith and may change without notice. A car shown as available may have been sold recently.</li>
          <li>Prices exclude RTO transfer charges, insurance and other statutory fees unless stated otherwise.</li>
          <li>EMI figures are indicative only. Final loan terms are decided by the lender.</li>
        </ul>
        <h2>Purchase</h2>
        <ul>
          <li>A sale is confirmed only after a written agreement and payment of the agreed booking amount.</li>
          <li>Customers are encouraged to inspect and test drive the vehicle and review all documents before purchase.</li>
          <li>Booking amounts and refunds are governed by the terms in the booking receipt.</li>
        </ul>
        <h2>Selling your car</h2>
        <p>Quotes given online or by phone are estimates subject to physical inspection and document verification.</p>
        <h2>Website use</h2>
        <ul>
          <li>Do not misuse forms, submit false information, or attempt to disrupt or gain unauthorised access to the website.</li>
          <li>All content, logos and images on this site belong to Cars By Rajat or their respective owners and may not be reused without permission.</li>
        </ul>
        <h2>Liability</h2>
        <p>To the extent permitted by law, we are not liable for indirect losses arising from use of this website. Nothing here limits your statutory consumer rights.</p>
        <h2>Governing law</h2>
        <p>These terms are governed by the laws of India, with jurisdiction in the courts of Nagpur, Maharashtra.</p>
      </article>
    </>
  );
}
