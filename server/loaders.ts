/**
 * Page data for the website. Each loader returns what the page used to read on the server;
 * the React page fetches it from GET /api/page/<name>?<query>.
 * Admin loaders check the session first (401 → login page, 403 → "admins only").
 */
import type { Prisma } from "@prisma/client";
import { db } from "./lib/db";
import { getSessionUser, requireCan, requireUser } from "./lib/auth";
import { notFound } from "./ctx";
import {
  getBrands, getBudgetBrackets, getCarBySlug, getCarsInBudget, getEnquiryOptions, getHomepageSections, getMakeModels,
  getModelFolders, getRandomCarPool, getSimilarCars, getStats, parseFilters, searchCars,
} from "./lib/cars";
import { getSettings } from "./lib/settings";
import { getAds } from "./lib/ads";
import { boostedThisWeek, readRotation } from "./lib/placement";
import { istDayBounds } from "@/lib/followups";
import { dateRange, readDateFilter } from "@/lib/dateRange";
import { carTitle, formatPrice, imageUrl } from "@/lib/format";
import { CAR_STATUSES, LEAD_STATUSES, LEAD_TYPES } from "@/lib/constants";
import { approvableSections, ownOnly, resolvePermissions } from "@/lib/permissions";
import { followUpScope, leadScope, requirementScope } from "./lib/scope";

/** Who sees which approval requests: admins all; others their own plus those they may decide. */
function approvalWhere(u: { id: string; role: string; perms: import("@/lib/permissions").Permissions }): Prisma.ApprovalRequestWhereInput {
  if (u.role === "ADMIN") return {};
  const sections = approvableSections(u);
  return sections.length ? { OR: [{ requestedById: u.id }, { section: { in: sections }, requestedById: { not: u.id } }] } : { requestedById: u.id };
}

export type Query = Record<string, string | undefined>;

/** Date → "YYYY-MM-DD" in IST, for <input type="date">. */
const istDay = (d: Date | null) => (d ? new Date(d.getTime() + 5.5 * 3600e3).toISOString().slice(0, 10) : undefined);

/** Cars that can be promoted in an ad. */
async function adCarOptions() {
  const prisma = await db();
  const cars = await prisma.car.findMany({
    where: { status: { in: ["AVAILABLE", "BOOKED"] } },
    orderBy: [{ brand: "asc" }, { model: "asc" }],
    select: { id: true, year: true, brand: true, model: true, variant: true, price: true, images: { orderBy: { position: "asc" }, take: 1, select: { file: true } } },
  });
  return cars.map((c) => ({ id: c.id, label: `${carTitle(c)} · ${formatPrice(c.price)}`, thumb: c.images[0] ? imageUrl(c.images[0].file, 1200) : null }));
}

export const loaders = {
  /* ───────────── WEBSITE ───────────── */

  /** Header, footer and contact details on every page. */
  site: async () => {
    const [settings, brands] = await Promise.all([getSettings(), getBrands().catch(() => [])]);
    return { settings, brands };
  },

  home: async () =>
    Promise.all([
      getHomepageSections(),
      getBrands(),
      getEnquiryOptions(),
      getStats(),
      getSettings(),
      getBudgetBrackets(),
      getModelFolders(),
      getAds("HOME_BANNER"),
    ]),

  cars: async (sp: Query) => {
    const f = parseFilters(sp);
    // "Shop by budget": a bare ?budget=… with no other filters shows sliders instead of the grid.
    const isBudgetView = sp.view !== "grid" && !!f.budget && !f.brand && !f.model && !f.body && !f.fuel && !f.transmission && !f.q && !f.sort;
    if (isBudgetView) {
      const [bracketCars, pool, s] = await Promise.all([getCarsInBudget(f.budget!), getRandomCarPool(), getSettings()]);
      const bracketIds = new Set(bracketCars.map((c) => c.id));
      // Fresh shuffle on every visit.
      const random = pool.filter((c) => !bracketIds.has(c.id));
      for (let i = random.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [random[i], random[j]] = [random[j], random[i]];
      }
      return { view: "budget" as const, budget: f.budget!, bracketCars, randomCars: random.slice(0, 12), s };
    }
    const [{ cars, available, pages }, brands, makeModels, s, ads] = await Promise.all([
      searchCars(f),
      getBrands(),
      getMakeModels(),
      getSettings(),
      getAds("CATALOGUE"),
    ]);
    return { view: "grid" as const, cars, available, pages, brands, makeModels, s, ads };
  },

  car: async (sp: Query) => {
    const car = await getCarBySlug(String(sp.slug || "").slice(0, 120));
    if (!car) notFound();
    const [similar, s, ads] = await Promise.all([getSimilarCars(car.id, car.brand, car.price), getSettings(), getAds("CAR_PAGE")]);
    return { car, similar, s, ads };
  },

  /* ───────────── ADMIN ───────────── */

  adminShell: async () => {
    const user = await requireUser();
    const prisma = await db();
    const p = user.perms;
    const [newLeads, openRequirements, dueFollowUps, pendingApprovals] = await Promise.all([
      p.leads.view ? prisma.enquiry.count({ where: { status: "NEW", ...leadScope(user) } }) : 0,
      p.requirements.view ? prisma.requirement.count({ where: { status: "OPEN", ...requirementScope(user) } }) : 0,
      p.followUps.view ? prisma.followUp.count({ where: { AND: [{ status: "PENDING", dueAt: { lt: istDayBounds().end } }, followUpScope(user)] } }) : 0,
      prisma.approvalRequest.count({ where: { AND: [{ status: "PENDING" }, approvalWhere(user)] } }),
    ]);
    return { user, newLeads, openRequirements, dueFollowUps, pendingApprovals };
  },

  /** Login page: tells the page to skip the form when already signed in. */
  adminSession: async () => {
    return { signedIn: !!(await getSessionUser()) };
  },

  adminDashboard: async () => {
    const user = await requireUser();
    // Without dashboard access the page shows only a welcome and links (never a 403: /admin is where 403s land).
    if (!user.perms.dashboard.view) return { restricted: true as const, user };
    const prisma = await db();
    const now = new Date();
    const d30 = new Date(now.getTime() - 30 * 86400000);
    const d60 = new Date(now.getTime() - 60 * 86400000);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const [live, newLeads, leads30, leadsPrev30, soldMonth, soldValue, views, byStatus, recent, topCars, leadDates] = await Promise.all([
      prisma.car.count({ where: { status: { in: ["AVAILABLE", "BOOKED"] } } }),
      prisma.enquiry.count({ where: { status: "NEW" } }),
      prisma.enquiry.count({ where: { createdAt: { gte: d30 } } }),
      prisma.enquiry.count({ where: { createdAt: { gte: d60, lt: d30 } } }),
      prisma.car.count({ where: { status: "SOLD", soldAt: { gte: monthStart } } }),
      prisma.car.aggregate({ where: { status: "SOLD", soldAt: { gte: monthStart } }, _sum: { price: true } }),
      prisma.car.aggregate({ _sum: { views: true } }),
      prisma.enquiry.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.enquiry.findMany({ orderBy: { createdAt: "desc" }, take: 6 }),
      prisma.car.findMany({
        where: { status: { in: ["AVAILABLE", "BOOKED"] } },
        orderBy: { views: "desc" },
        take: 5,
        include: { images: { orderBy: { position: "asc" }, take: 1 }, _count: { select: { enquiries: true } } },
      }),
      prisma.enquiry.findMany({ where: { createdAt: { gte: d30 } }, select: { createdAt: true } }),
    ]);
    return { restricted: false as const, user, live, newLeads, leads30, leadsPrev30, soldMonth, soldValue, views, byStatus, recent, topCars, leadDates };
  },

  adminCars: async (sp: Query) => {
    const user = await requireCan("cars", "view");
    const PER = 20;
    const q = (sp.q || "").slice(0, 60).trim();
    const status = (CAR_STATUSES as readonly string[]).includes(sp.status || "") ? sp.status : undefined;
    const page = Math.max(1, parseInt(sp.page || "1", 10) || 1);
    const where: Prisma.CarWhereInput = {};
    if (status) where.status = status;
    if (q) where.OR = [{ brand: { contains: q, mode: "insensitive" } }, { model: { contains: q, mode: "insensitive" } }, { variant: { contains: q, mode: "insensitive" } }, { regState: { contains: q, mode: "insensitive" } }];
    const prisma = await db();
    const [cars, total, counts] = await Promise.all([
      prisma.car.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * PER,
        take: PER,
        include: { images: { orderBy: { position: "asc" }, take: 1 }, _count: { select: { enquiries: true, images: true } } },
      }),
      prisma.car.count({ where }),
      prisma.car.groupBy({ by: ["status"], _count: { _all: true } }),
    ]);
    return { user, q, status, page, PER, cars, total, counts };
  },

  adminCar: async (sp: Query) => {
    await requireCan("cars", "edit");
    const prisma = await db();
    const car = await prisma.car.findUnique({
      where: { id: String(sp.id || "") },
      include: { images: { orderBy: { position: "asc" }, select: { id: true, file: true } }, _count: { select: { enquiries: true } } },
    });
    if (!car) notFound();
    return { car };
  },

  /** Pages that only need a signed-in user (new car, my account). */
  adminMe: async () => ({ me: await requireUser() }),

  adminCarNew: async () => ({ me: await requireCan("cars", "create") }),

  adminAds: async () => {
    await requireCan("ads", "view");
    const prisma = await db();
    const ads = await prisma.ad.findMany({
      orderBy: [{ position: "asc" }, { createdAt: "desc" }],
      include: { car: { select: { images: { orderBy: { position: "asc" }, take: 1, select: { file: true } } } } },
    });
    return { ads };
  },

  adminAdNew: async () => {
    await requireCan("ads", "create");
    return { cars: await adCarOptions() };
  },

  adminAd: async (sp: Query) => {
    await requireCan("ads", "edit");
    const prisma = await db();
    const ad = await prisma.ad.findUnique({ where: { id: String(sp.id || "") } });
    if (!ad) notFound();
    return {
      clicks: ad.clicks,
      cars: await adCarOptions(),
      initial: {
        id: ad.id,
        title: ad.title,
        subtitle: ad.subtitle,
        cta: ad.cta,
        href: ad.href,
        placement: ad.placement,
        carId: ad.carId,
        startsAt: istDay(ad.startsAt),
        endsAt: istDay(ad.endsAt),
        active: ad.active,
        imageSrc: ad.image ? imageUrl(ad.image, 1200) : null,
      },
    };
  },

  adminSettings: async () => {
    await requireCan("settings", "view");
    return { s: (await getSettings()) as Record<string, string> };
  },

  adminUsers: async () => {
    const me = await requireUser("ADMIN");
    const prisma = await db();
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, email: true, role: true, active: true, lastLoginAt: true, permissions: true },
    });
    return { me, users: users.map(({ permissions, ...u }) => ({ ...u, perms: resolvePermissions(u.role, permissions), customPerms: !!permissions })) };
  },

  adminActivity: async () => {
    await requireCan("activity", "view");
    const prisma = await db();
    const [errors, logs, errorCount] = await Promise.all([
      prisma.errorLog.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
      prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 80 }),
      prisma.errorLog.count(),
    ]);
    return { errors, logs, errorCount };
  },

  adminRequirements: async (sp: Query) => {
    const user = await requireCan("requirements", "view");
    const scope = requirementScope(user);
    const tab = (["OPEN", "FULFILLED", "CANCELLED", "ALL"] as const).find((t) => t === sp.status) ?? "OPEN";
    const q = (sp.q || "").slice(0, 60).trim();
    const where: Prisma.RequirementWhereInput = { ...scope };
    if (tab !== "ALL") where.status = tab;
    if (q) where.OR = [{ customerName: { contains: q, mode: "insensitive" } }, { brand: { contains: q, mode: "insensitive" } }, { model: { contains: q, mode: "insensitive" } }, { phone: { contains: q.replace(/\D/g, "") || q, mode: "insensitive" } }];
    const prisma = await db();
    const [items, counts, stock] = await Promise.all([
      prisma.requirement.findMany({
        where,
        orderBy: tab === "FULFILLED" ? { fulfilledAt: "desc" } : { createdAt: "desc" },
        take: 200,
        include: { matchedCar: { select: { id: true, slug: true, year: true, brand: true, model: true, variant: true, price: true } } },
      }),
      prisma.requirement.groupBy({ by: ["status"], where: scope, _count: { _all: true } }),
      prisma.car.findMany({ select: { brand: true, model: true }, distinct: ["brand", "model"] }),
    ]);
    return { tab, q, items, counts, stock };
  },

  adminPlacement: async () => {
    await requireCan("placement", "view");
    const prisma = await db();
    const [cars, rot] = await Promise.all([
      prisma.car.findMany({
        where: { status: { in: ["AVAILABLE", "BOOKED"] } },
        orderBy: { createdAt: "desc" },
        select: {
          id: true, brand: true, model: true, variant: true, year: true, price: true, status: true, createdAt: true,
          featured: true, featuredRank: true, pinRank: true,
          images: { orderBy: { position: "asc" }, take: 1, select: { file: true } },
        },
      }),
      readRotation(),
    ]);
    const boosted = boostedThisWeek(cars.filter((c) => c.pinRank === null), rot);
    const oldCount = cars.filter((c) => c.status === "AVAILABLE" && c.createdAt.getTime() < Date.now() - rot.days * 864e5).length;
    return { cars, rot, boosted, oldCount };
  },

  adminLeads: async (sp: Query) => {
    const user = await requireCan("leads", "view");
    const PER = 25;
    const status = (LEAD_STATUSES as readonly string[]).includes(sp.status || "") ? sp.status : undefined;
    const type = (LEAD_TYPES as readonly string[]).includes(sp.type || "") ? sp.type : undefined;
    const q = (sp.q || "").slice(0, 60).trim();
    const car = sp.car && /^[a-z0-9]{10,40}$/i.test(sp.car) ? sp.car : undefined;
    const page = Math.max(1, parseInt(sp.page || "1", 10) || 1);
    const dates = readDateFilter(sp);
    const range = dateRange(dates);
    // Status counts follow the person's scope and the chosen dates.
    const scope: Prisma.EnquiryWhereInput = { ...leadScope(user), ...(range ? { createdAt: range } : {}) };
    const where: Prisma.EnquiryWhereInput = { ...scope };
    if (status) where.status = status;
    if (type) where.type = type;
    if (car) where.carId = car;
    if (q) where.OR = [{ name: { contains: q, mode: "insensitive" } }, { phone: { contains: q.replace(/\D/g, "") || q, mode: "insensitive" } }, { carLabel: { contains: q, mode: "insensitive" } }, { sellModel: { contains: q, mode: "insensitive" } }];
    const prisma = await db();
    // Who can be picked in "Assigned to": only for people who see every enquiry and may edit.
    const canAssign = user.perms.leads.edit && !ownOnly(user, "leads");
    const [leads, total, counts, carInfo, team] = await Promise.all([
      prisma.enquiry.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER, take: PER, include: { car: { select: { slug: true } } } }),
      prisma.enquiry.count({ where }),
      prisma.enquiry.groupBy({ by: ["status"], where: scope, _count: { _all: true } }),
      car ? prisma.car.findUnique({ where: { id: car }, select: { brand: true, model: true, variant: true, year: true } }) : null,
      prisma.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, active: true } }),
    ]);
    const names = Object.fromEntries(team.map((t) => [t.id, t.name]));
    const assignees = canAssign ? team.filter((t) => t.active).map(({ id, name }) => ({ id, name })) : [];
    return { user, PER, status, type, q, car, page, leads, total, counts, carInfo, names, assignees, canAssign, ownOnly: ownOnly(user, "leads"), ...dates };
  },

  adminFollowUps: async (sp: Query) => {
    const user = await requireCan("followUps", "view");
    const scope = followUpScope(user);
    const tab = (["DUE", "UPCOMING", "DONE", "ALL"] as const).find((t) => t === sp.tab) ?? "DUE";
    const q = (sp.q || "").slice(0, 60).trim();
    const { start, end } = istDayBounds();
    const byTab: Record<string, Prisma.FollowUpWhereInput> = {
      DUE: { status: "PENDING", dueAt: { lt: end } },
      UPCOMING: { status: "PENDING", dueAt: { gte: end } },
      DONE: { status: "DONE" },
      ALL: {},
    };
    const where: Prisma.FollowUpWhereInput = { AND: [scope, byTab[tab]] };
    if (q) where.OR = [{ name: { contains: q, mode: "insensitive" } }, { phone: { contains: q.replace(/\D/g, "") || q, mode: "insensitive" } }, { topic: { contains: q, mode: "insensitive" } }];
    const inScope = (w: Prisma.FollowUpWhereInput): Prisma.FollowUpWhereInput => ({ AND: [scope, w] });
    const prisma = await db();
    const [items, overdue, today, upcoming, done] = await Promise.all([
      prisma.followUp.findMany({ where, orderBy: tab === "DONE" ? { doneAt: "desc" } : { dueAt: "asc" }, take: 300 }),
      prisma.followUp.count({ where: inScope({ status: "PENDING", dueAt: { lt: start } }) }),
      prisma.followUp.count({ where: inScope({ status: "PENDING", dueAt: { gte: start, lt: end } }) }),
      prisma.followUp.count({ where: inScope(byTab.UPCOMING) }),
      prisma.followUp.count({ where: inScope(byTab.DONE) }),
    ]);
    return { tab, q, start, end, items, overdue, today, upcoming, done };
  },

  /** Admins: every request to decide. Staff: their own requests, plus others' in sections where they have Approve. */
  adminApprovals: async () => {
    const me = await requireUser();
    const prisma = await db();
    const visible = approvalWhere(me);
    const approvable = new Set<string>(approvableSections(me));
    const [pending, decided] = await Promise.all([
      prisma.approvalRequest.findMany({ where: { AND: [{ status: "PENDING" }, visible] }, orderBy: { createdAt: "asc" }, take: 200 }),
      prisma.approvalRequest.findMany({ where: { AND: [{ status: { not: "PENDING" } }, visible] }, orderBy: { decidedAt: "desc" }, take: 50 }),
    ]);
    const canDecide = (r: { section: string; requestedById: string }) => me.role === "ADMIN" || (approvable.has(r.section) && r.requestedById !== me.id);
    return { me, pending: pending.map((r) => ({ ...r, canDecide: canDecide(r) })), decided, approver: me.role === "ADMIN" || approvable.size > 0 };
  },
};

export type Loaders = typeof loaders;
export type LoaderName = keyof Loaders;
export type LoaderData<K extends LoaderName> = Awaited<ReturnType<Loaders[K]>>;
