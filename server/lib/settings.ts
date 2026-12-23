import { cached } from "../cache";
import { db } from "./db";
import { DEFAULT_SETTINGS, type SiteSettings } from "@/lib/site";

export const SITE_URL = (process.env.SITE_URL || "http://localhost:5173").replace(/\/$/, "");

export const getSettings = cached(
  async (): Promise<SiteSettings> => {
    try {
      const prisma = await db();
      const rows = await prisma.setting.findMany();
      const s = { ...DEFAULT_SETTINGS };
      for (const r of rows) if (r.key in s) (s as Record<string, string>)[r.key] = r.value;
      return s;
    } catch {
      return DEFAULT_SETTINGS;
    }
  },
  ["site-settings"],
  { tags: ["settings"], revalidate: 3600 }
);
