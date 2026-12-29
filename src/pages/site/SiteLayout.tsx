import { Outlet, useLocation } from "react-router";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { MobileActionBar } from "@/components/site/MobileActionBar";
import { ConsentAndAnalytics } from "@/components/site/ConsentAndAnalytics";
import { PdfSelectionProvider } from "@/components/site/PdfSelectionProvider";
import { SiteDataContext, type SiteData } from "@/components/site/SiteData";
import { MotionProvider } from "@/components/motion";
import { JsonLd } from "@/components/Meta";
import { PageBoundary } from "@/components/PageBoundary";
import { useLoader } from "@/lib/loader";
import { DEFAULT_SETTINGS, telHref, waHref, SITE_URL, SITE_NAME } from "@/lib/site";

const FALLBACK: SiteData = { settings: DEFAULT_SETTINGS, brands: [] };

export default function SiteLayout() {
  // Shown with the default contact details until the saved ones arrive.
  const data = useLoader("site") ?? FALLBACK;
  // The Buy Cars list has no bottom Call / WhatsApp bar on phones: more room for the cars.
  const showBar = useLocation().pathname !== "/cars";
  const s = data.settings;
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
    <SiteDataContext.Provider value={data}>
      <PdfSelectionProvider
        dockLow={!showBar}
        dealer={{
          phone: s.phone,
          whatsapp: s.whatsapp,
          address: s.address,
          pageUrl: `${SITE_URL}/cars`,
        }}
      >
        <Header phone={s.phone} telHref={telHref(s.phone)} waHref={wa} />
        <main id="main" className={`pt-16 lg:pt-20 lg:pb-0 ${showBar ? "pb-20" : "pb-0"}`}>
          <MotionProvider>
            <PageBoundary>
              <Outlet />
            </PageBoundary>
          </MotionProvider>
        </main>
        <Footer />
        <MobileActionBar tel={telHref(s.phone)} wa={wa} hideBar={!showBar} />
        <ConsentAndAnalytics gaId={import.meta.env.VITE_GA_ID} />
        <JsonLd data={jsonLd} />
      </PdfSelectionProvider>
    </SiteDataContext.Provider>
  );
}
