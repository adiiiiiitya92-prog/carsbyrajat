import { useEffect } from "react";
import { useLocation } from "react-router";
import { SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/site";

export const DEFAULT_TITLE = `${SITE_NAME} | ${SITE_TAGLINE}`;
export const DEFAULT_DESCRIPTION =
  "Buy certified second-hand cars in Nagpur from Cars By Rajat. Handpicked, inspected pre-owned cars with transparent pricing, easy finance, RC transfer and exchange.";

function setMeta(attr: "name" | "property", key: string, value: string | null) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (value === null) return el?.remove();
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = value;
}

function setCanonical(href: string | null) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (href === null) return el?.remove();
  if (!el) {
    el = document.createElement("link");
    el.rel = "canonical";
    document.head.appendChild(el);
  }
  el.href = href;
}

/** Page title and meta tags (what Next.js `metadata` did). `title` gets " | Cars By Rajat" unless `absolute`. */
export function Meta({
  title,
  absolute,
  description = DEFAULT_DESCRIPTION,
  canonical,
  image,
  noindex,
  admin,
}: {
  title?: string;
  absolute?: boolean;
  description?: string;
  canonical?: string;
  image?: string | null;
  noindex?: boolean;
  admin?: boolean;
}) {
  const { pathname } = useLocation();
  useEffect(() => {
    const full = !title ? (admin ? `Dashboard · Admin · ${SITE_NAME}` : DEFAULT_TITLE) : absolute ? title : admin ? `${title} · Admin · ${SITE_NAME}` : `${title} | ${SITE_NAME}`;
    document.title = full;
    setMeta("name", "description", description);
    setMeta("name", "robots", noindex || admin ? "noindex, nofollow" : "index, follow");
    setCanonical(canonical ? `${SITE_URL}${canonical}` : null);
    setMeta("property", "og:title", full);
    setMeta("property", "og:description", description);
    setMeta("property", "og:url", `${SITE_URL}${canonical ?? pathname}`);
    setMeta("property", "og:image", image ?? `${SITE_URL}/opengraph-image.jpg`);
  }, [title, absolute, description, canonical, image, noindex, admin, pathname]);
  return null;
}

/** schema.org data for search engines. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
