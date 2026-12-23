import { PUBLIC_STATUSES } from "./cars";
import { cached } from "../cache";
import { db } from "./db";

export { AD_PLACEMENTS, adState, isSafeAdHref, type AdPlacement } from "@/lib/adConfig";
import type { AdPlacement } from "@/lib/adConfig";

export type PublicAd = { id: string; title: string; subtitle: string | null; cta: string | null; image: string | null };

export const getAds = cached(
  async (placement: AdPlacement): Promise<PublicAd[]> => {
    try {
      const prisma = await db();
      const now = new Date();
      const ads = await prisma.ad.findMany({
        where: {
          placement,
          active: true,
          OR: [{ carId: null }, { car: { status: { in: PUBLIC_STATUSES } } }],
          AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gte: now } }] }],
        },
        orderBy: [{ position: "asc" }, { createdAt: "desc" }],
        take: 10,
        include: { car: { select: { images: { orderBy: { position: "asc" }, take: 1, select: { file: true } } } } },
      });
      return ads.map((a) => ({
        id: a.id,
        title: a.title,
        subtitle: a.subtitle,
        cta: a.cta,
        image: a.image ?? a.car?.images[0]?.file ?? null,
      }));
    } catch {
      return []; // an ads problem must never take a page down
    }
  },
  ["ads"],
  // Short revalidate so scheduled start/end dates take effect without a save.
  { tags: ["ads", "cars"], revalidate: 300 }
);
