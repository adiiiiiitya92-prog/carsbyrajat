import { createContext, useContext } from "react";
import { DEFAULT_SETTINGS, type SiteSettings } from "@/lib/site";

/** Contact details and brands shown on every page (loaded once by the site layout). */
export type SiteData = { settings: SiteSettings; brands: { brand: string; count: number }[] };
export const SiteDataContext = createContext<SiteData>({ settings: DEFAULT_SETTINGS, brands: [] });
export const useSiteData = () => useContext(SiteDataContext);
export const useSettings = () => useContext(SiteDataContext).settings;
