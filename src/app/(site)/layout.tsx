import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { MobileActionBar } from "@/components/site/MobileActionBar";
import { ConsentAndAnalytics } from "@/components/site/ConsentAndAnalytics";
import { PdfSelectionProvider } from "@/components/site/PdfSelectionProvider";
import { MotionProvider } from "@/components/motion";
import { getSettings, telHref, waHref, SITE_URL, SITE_NAME } from "@/lib/site";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  const wa = waHref(s.whatsapp, "Hi Cars By Rajat, I'm interested in buying a car.");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "AutoDealer",
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/images/logo.png`,
    image: `${SITE_URL}/opengraph-image.jpg`,
    telephone: s.phone,
    ...(s.email ? { email: s.email } : {}),
    address: { "@type": "PostalAddress", streetAddress: s.address, addressLocality: "Nagpur", addressRegion: "Maharashtra", addressCountry: "IN" },
    sameAs: [s.instagram].filter(Boolean),
  };
  return (
    <PdfSelectionProvider
      dealer={{
        phone: s.phone,
        whatsapp: s.whatsapp,
        address: s.address,
        pageUrl: `${SITE_URL}/cars`,
      }}
    >
      <Header phone={s.phone} telHref={telHref(s.phone)} waHref={wa} />
      <main id="main" className="pt-16 lg:pt-20 pb-20 lg:pb-0">
        <MotionProvider>{children}</MotionProvider>
      </main>
      <Footer />
      <MobileActionBar tel={telHref(s.phone)} wa={wa} />
      <ConsentAndAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </PdfSelectionProvider>
  );
}
