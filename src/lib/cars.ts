import { unstable_cache } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma, tuneDb } from "./db";
import { PAGE_SIZE } from "./constants";
import { carTitle } from "./format";

export const PUBLIC_STATUSES = ["AVAILABLE", "BOOKED", "SOLD"];

const withImages = { images: { orderBy: { position: "asc" as const } } };
export type CarWithImages = Prisma.CarGetPayload<{ include: typeof withImages }>;

export const imageUrl = (file: string, size: 480 | 1200 = 1200) => `/media/${file}-${size}.webp`;

export type CarFilters = {
  q?: string;
  brand?: string;
  fuel?: string;
  transmission?: string;
  body?: string;
  budget?: string; // "min-max", max 0 = no upper bound
  sort?: string;
  page?: number;
};

export function parseFilters(sp: Record<string, string | string[] | undefined>): CarFilters {
  const one = (k: string) => {
    const v = sp[k];
    const s = Array.isArray(v) ? v[0] : v;
    return s ? String(s).slice(0, 60) : undefined;
  };
  const page = Math.max(1, Math.min(500, parseInt(one("page") || "1", 10) || 1));
  return {
    q: one("q"),
    brand: one("brand"),
    fuel: one("fuel"),
    transmission: one("transmission"),
    body: one("body"),
    budget: one("budget"),
    sort: one("sort"),
    page,
  };
}

function buildWhere(f: CarFilters): Prisma.CarWhereInput {
  const where: Prisma.CarWhereInput = { status: { in: PUBLIC_STATUSES } };
  if (f.brand) where.brand = f.brand;
  if (f.fuel) where.fuel = f.fuel;
  if (f.transmission) where.transmission = f.transmission;
  if (f.body) where.bodyType = f.body;
  if (f.budget && /^\d+-\d+$/.test(f.budget)) {
    const [min, max] = f.budget.split("-").map(Number);
    where.price = max > 0 ? { gte: min, lte: max } : { gte: min };
  }
  if (f.q) {
    const terms = f.q.trim().split(/\s+/).slice(0, 5);
    where.AND = terms.map((t) => ({
      OR: [{ brand: { contains: t } }, { model: { contains: t } }, { variant: { contains: t } }],
    }));
  }
  return where;
}

function buildOrder(sort?: string): Prisma.CarOrderByWithRelationInput[] {
  switch (sort) {
    case "price-asc":
      return [{ price: "asc" }];
    case "price-desc":
      return [{ price: "desc" }];
    case "km-asc":
      return [{ kmDriven: "asc" }];
    case "year-desc":
      return [{ year: "desc" }];
    default:
      // Available first, then newest
      return [{ status: "asc" }, { createdAt: "desc" }];
  }
}

export const searchCars = unstable_cache(
  async (f: CarFilters) => {
    await tuneDb();
    const where = buildWhere(f);
    const page = f.page || 1;
    const [total, cars] = await Promise.all([
      prisma.car.count({ where }),
      prisma.car.findMany({
        where,
        orderBy: buildOrder(f.sort),
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        include: { images: { orderBy: { position: "asc" }, take: 6 } },
      }),
    ]);
    return { total, cars, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
  },
  ["search-cars"],
  { tags: ["cars"], revalidate: 600 }
);

export const getFeaturedCars = unstable_cache(
  async (limit = 10) => {
    await tuneDb();
    const featured = await prisma.car.findMany({
      where: { status: { in: ["AVAILABLE", "BOOKED"] } },
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
      take: limit,
      include: { images: { orderBy: { position: "asc" }, take: 6 } },
    });
    return featured;
  },
  ["featured-cars"],
  { tags: ["cars"], revalidate: 600 }
);

export const getHomepageSections = unstable_cache(
  async () => {
    await tuneDb();
    const [featured, suvs, budget, sedans] = await Promise.all([
      prisma.car.findMany({
        where: { status: { in: ["AVAILABLE", "BOOKED"] } },
        orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
        take: 8,
        include: { images: { orderBy: { position: "asc" }, take: 6 } },
      }),
      prisma.car.findMany({
        where: {
          status: { in: ["AVAILABLE", "BOOKED"] },
          bodyType: { in: ["SUV", "MUV"] },
        },
        orderBy: [{ createdAt: "desc" }],
        take: 8,
        include: { images: { orderBy: { position: "asc" }, take: 6 } },
      }),
      prisma.car.findMany({
        where: {
          status: { in: ["AVAILABLE", "BOOKED"] },
          price: { lte: 1000000 },
        },
        orderBy: [{ price: "asc" }],
        take: 8,
        include: { images: { orderBy: { position: "asc" }, take: 6 } },
      }),
      prisma.car.findMany({
        where: {
          status: { in: ["AVAILABLE", "BOOKED"] },
          bodyType: { in: ["Sedan", "Luxury"] },
        },
        orderBy: [{ createdAt: "desc" }],
        take: 8,
        include: { images: { orderBy: { position: "asc" }, take: 6 } },
      }),
    ]);
    const week = Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000));
    const shuffle = <T>(arr: T[], seed: number): T[] => {
      const a = [...arr];
      let s = seed;
      for (let i = a.length - 1; i > 0; i--) {
        s = (s * 1103515245 + 12345) & 0x7fffffff;
        const j = s % (i + 1);
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    return {
      featured: shuffle(featured, week),
      suvs: shuffle(suvs, week + 1),
      budget: shuffle(budget, week + 2),
      sedans: shuffle(sedans, week + 3),
    };
  },
  ["homepage-sections"],
  { tags: ["cars"], revalidate: 600 }
);

export const getCarBySlug = unstable_cache(
  async (slug: string) => {
    await tuneDb();
    return prisma.car.findFirst({ where: { slug, status: { in: PUBLIC_STATUSES } }, include: withImages });
  },
  ["car-by-slug"],
  { tags: ["cars"], revalidate: 600 }
);

export const getSimilarCars = unstable_cache(
  async (carId: string, brand: string, price: number) => {
    const LIMIT = 8;
    const include = { images: { orderBy: { position: "asc" as const }, take: 6 } };
    const close = await prisma.car.findMany({
      where: {
        id: { not: carId },
        status: "AVAILABLE",
        OR: [{ brand }, { price: { gte: Math.round(price * 0.7), lte: Math.round(price * 1.3) } }],
      },
      take: 20,
      include,
    });
    // Same brand first, then nearest price.
    close.sort((a, b) => Number(b.brand === brand) - Number(a.brand === brand) || Math.abs(a.price - price) - Math.abs(b.price - price));
    const picked = close.slice(0, LIMIT);
    if (picked.length >= LIMIT) return picked;
    const more = await prisma.car.findMany({
      where: { id: { notIn: [carId, ...picked.map((c) => c.id)] }, status: "AVAILABLE" },
      orderBy: { createdAt: "desc" },
      take: LIMIT - picked.length,
      include,
    });
    return [...picked, ...more];
  },
  ["similar-cars"],
  { tags: ["cars"], revalidate: 600 }
);

export const getBrands = unstable_cache(
  async () => {
    const rows = await prisma.car.groupBy({
      by: ["brand"],
      where: { status: { in: PUBLIC_STATUSES } },
      _count: { _all: true },
      orderBy: { brand: "asc" },
    });
    return rows.map((r) => ({ brand: r.brand, count: r._count._all }));
  },
  ["brands"],
  { tags: ["cars"], revalidate: 600 }
);

/** Lightweight list for the enquiry "which car?" picker. */
export const getEnquiryOptions = unstable_cache(
  async () => {
    const cars = await prisma.car.findMany({
      where: { status: { in: ["AVAILABLE", "BOOKED"] } },
      orderBy: [{ brand: "asc" }, { model: "asc" }],
      select: { id: true, year: true, brand: true, model: true, variant: true, price: true },
      take: 500,
    });
    return cars.map((c) => ({ id: c.id, label: carTitle(c), price: c.price, brand: c.brand }));
  },
  ["enquiry-options"],
  { tags: ["cars"], revalidate: 600 }
);

export const getStats = unstable_cache(
  async () => {
    const [available, sold] = await Promise.all([
      prisma.car.count({ where: { status: "AVAILABLE" } }),
      prisma.car.count({ where: { status: "SOLD" } }),
    ]);
    return { available, sold };
  },
  ["public-stats"],
  { tags: ["cars"], revalidate: 600 }
);
