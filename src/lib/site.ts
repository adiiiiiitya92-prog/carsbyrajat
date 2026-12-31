/** Public address of the website (VITE_SITE_URL at build time; the browser's own address otherwise). */
export const SITE_URL = ((import.meta.env?.VITE_SITE_URL as string | undefined) || (typeof location !== "undefined" ? location.origin : "")).replace(/\/$/, "");
export const SITE_NAME = "Cars By Rajat";
/** PDF brochure sharing (car page button, long-press select on cards). Off for now; the code stays. */
export const PDF_SHARE_ENABLED = false;

export const SITE_TAGLINE = "Trusted Pre-Owned Cars in Nagpur";

export type SiteSettings = {
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  mapUrl: string;
  instagram: string;
  instagramFollowers: string;
  hours: string;
};

export const DEFAULT_SETTINGS: SiteSettings = {
  phone: "+91 75592 18346",
  whatsapp: "918378070386",
  email: "",
  address: "Nagpur, Maharashtra",
  mapUrl: "https://www.google.com/maps/search/?api=1&query=Cars+By+Rajat+Nagpur",
  instagram: "https://www.instagram.com/carsbyrajat/",
  instagramFollowers: "102K+",
  hours: "",
};

export const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS) as (keyof SiteSettings)[];

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
export function waHref(number: string, text?: string) {
  const n = number.replace(/\D/g, "");
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
