import { ALLOWED_ORIGINS, IS_PROD, PORT } from "./env";
import express, { type NextFunction, type Request, type Response } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { NotFoundSignal, RedirectSignal, runWithCtx } from "./ctx";
import { db } from "./lib/db";
import { AuthError, audit, getSessionUser } from "./lib/auth";
import { leadScope } from "./lib/scope";
import { dateRange, readDateFilter } from "@/lib/dateRange";
import { rateLimit } from "./lib/rate-limit";
import { clientIp, hashIp } from "./lib/request";
import { PUBLIC_STATUSES, getCarBySlug } from "./lib/cars";
import { SITE_URL } from "./lib/settings";
import { loaders, type LoaderName } from "./loaders";
import * as adminActions from "./actions/admin";
import * as enquiryActions from "./actions/enquiry";
import { isSafeAdHref } from "@/lib/adConfig";
import { LEAD_STATUSES, LEAD_TYPES } from "@/lib/constants";
import { carTitle, formatKm, formatPrice, imageUrl, ownerLabel } from "@/lib/format";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", "loopback");

/* ───────────── Who may call ─────────────
   The website (CORS_ORIGIN) calls with the login cookie. In development any localhost page may. */
const originAllowed = (origin: string) =>
  ALLOWED_ORIGINS.has(origin) || (!IS_PROD && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && originAllowed(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Vary", "Origin");
  }
  if (req.method === "OPTIONS") {
    if (!origin || !originAllowed(origin)) return res.sendStatus(403);
    res.setHeader("Access-Control-Allow-Methods", "GET, POST");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Max-Age", "86400");
    return res.sendStatus(204);
  }
  // Writes only from the website itself (browsers always send Origin on POST): blocks cross-site form posts.
  if (req.method !== "GET" && req.method !== "HEAD" && (!origin || !originAllowed(origin))) {
    return res.status(403).json({ error: "Forbidden" });
  }
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

/** Body parsers read the request in stream callbacks, which lose the request context; so it is set per handler. */
type Handler = (req: Request, res: Response) => Promise<unknown>;
const h = (fn: Handler) => (req: Request, res: Response) => runWithCtx(req, res, () => fn(req, res));

const json = express.json({ limit: "64kb" });
const noStore = (res: Response) => res.setHeader("Cache-Control", "no-store");

/** Dates go out as ISO strings; the website turns them back into Date objects. */
function query(req: Request): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(req.query)) {
    const s = Array.isArray(v) ? v[0] : v;
    if (typeof s === "string") out[k] = s.slice(0, 200);
  }
  return out;
}

async function logServerError(err: unknown, path: string) {
  console.error(`[api] ${path}`, err);
  try {
    const e = err instanceof Error ? err : new Error(String(err));
    await (await db()).errorLog.create({ data: { source: "server", message: e.message.slice(0, 500), stack: e.stack?.slice(0, 3000), path: path.slice(0, 200) } });
  } catch {}
}

/* ───────────── Health ───────────── */

app.get(["/health", "/api/health"], h(async (_req, res) => {
  noStore(res);
  try {
    await (await db()).$queryRaw`SELECT 1`;
    res.json({ ok: true });
  } catch {
    res.status(503).json({ ok: false });
  }
}));

/* ───────────── Page data ───────────── */

app.get("/api/page/:name", h(async (req, res) => {
  noStore(res);
  const name = String(req.params.name) as LoaderName;
  if (!Object.hasOwn(loaders, name)) return res.status(404).json({ error: "Unknown page" });
  try {
    res.json(await loaders[name](query(req)));
  } catch (err) {
    if (err instanceof AuthError) return res.status(err.code === "UNAUTHORIZED" ? 401 : 403).json({ error: err.code });
    if (err instanceof NotFoundSignal) return res.status(404).json({ error: "Not found" });
    await logServerError(err, req.path);
    res.status(500).json({ error: "Something went wrong" });
  }
}));

/* ───────────── Actions (forms and buttons) ─────────────
   POST /api/action/<name>, multipart body: "$args" = JSON arguments, a {"$form":1} argument is the rest of the form. */

type AnyAction = (...args: unknown[]) => Promise<unknown>;
const ACTIONS = new Map<string, AnyAction>(
  Object.entries({ ...adminActions, ...enquiryActions } as unknown as Record<string, unknown>).filter((e): e is [string, AnyAction] => typeof e[1] === "function")
);

app.post("/api/action/:name", express.raw({ type: () => true, limit: "1mb" }), h(async (req, res) => {
  noStore(res);
  const fn = ACTIONS.get(String(req.params.name));
  if (!fn) return res.status(404).json({ error: "Unknown action" });
  let args: unknown[];
  try {
    const type = String(req.headers["content-type"] || "");
    const body = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (type.startsWith("application/json")) {
      args = JSON.parse(body.toString("utf8") || "[]");
    } else {
      const form = await new globalThis.Request("http://api.local/", { method: "POST", headers: { "content-type": type }, body: new Uint8Array(body) }).formData();
      const raw = String(form.get("$args") ?? "[]");
      form.delete("$args");
      args = (JSON.parse(raw) as unknown[]).map((a) => (a && typeof a === "object" && "$form" in a ? form : a));
    }
    if (!Array.isArray(args) || args.length > 5) throw new Error("bad args");
  } catch {
    return res.status(400).json({ error: "Bad request" });
  }
  try {
    const value = await fn(...args);
    res.json({ value: value ?? null });
  } catch (err) {
    if (err instanceof RedirectSignal) return res.json({ redirect: err.to });
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED") return res.status(401).json({ error: "Your session has expired. Please sign in again." });
    if (msg === "FORBIDDEN") return res.status(403).json({ error: "You do not have permission to do this. Ask an admin." });
    await logServerError(err, `action ${String(req.params.name)}`);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  }
}));

/* ───────────── Small endpoints ───────────── */

app.post("/api/cars/:id/view", h(async (req, res) => {
  const id = String(req.params.id);
  if (!/^[a-z0-9]{10,40}$/i.test(id)) return res.sendStatus(400);
  const ip = await hashIp(clientIp());
  if ((await rateLimit(`view:${ip}:${id}`, 1, 3600e3)).ok && (await rateLimit(`views:${ip}`, 120, 3600e3)).ok) {
    await (await db()).car.updateMany({ where: { id }, data: { views: { increment: 1 } } }).catch(() => {});
  }
  res.sendStatus(204);
}));

app.post("/api/log-error", express.json({ limit: "8kb", type: () => true }), h(async (req, res) => {
  const ip = await hashIp(clientIp());
  if (!(await rateLimit(`logerr:${ip}`, 10, 600e3)).ok) return res.sendStatus(429);
  const body = (req.body ?? {}) as { message?: unknown; stack?: unknown; path?: unknown };
  const str = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : undefined);
  const message = str(body.message, 500);
  if (!message) return res.sendStatus(400);
  try {
    await (await db()).errorLog.create({ data: { source: "client", message, stack: str(body.stack, 3000), path: str(body.path, 200) } });
  } catch {}
  res.sendStatus(204);
}));

const PdfSchema = z.object({ slugs: z.array(z.string().min(1).max(120)).min(1).max(15) });

app.post("/api/cars/pdf-details", json, h(async (req, res) => {
  const parsed = PdfSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid car selection" });
  try {
    const slugs = [...new Set(parsed.data.slugs)];
    const rows = await (await db()).car.findMany({
      where: { slug: { in: slugs }, status: { in: PUBLIC_STATUSES } },
      include: { images: { orderBy: { position: "asc" } } },
    });
    const bySlug = new Map(rows.map((r) => [r.slug, r]));
    const cars = slugs
      .map((s) => bySlug.get(s))
      .filter((c): c is NonNullable<typeof c> => !!c)
      .map((car) => ({
        id: car.id, slug: car.slug, brand: car.brand, model: car.model, variant: car.variant, year: car.year, price: car.price,
        kmDriven: car.kmDriven, fuel: car.fuel, transmission: car.transmission, bodyType: car.bodyType, owners: car.owners,
        color: car.color, regState: car.regState, insurance: car.insurance, description: car.description, features: car.features,
        status: car.status, images: car.images.map((i) => ({ file: i.file, width: i.width, height: i.height })),
      }));
    res.json({ cars });
  } catch (err) {
    await logServerError(err, req.path);
    res.status(500).json({ error: "Failed to load car details" });
  }
}));

/** Counts the click, then sends the visitor to the ad's link (or the promoted car) on the website. */
app.get("/api/ads/:id/click", h(async (req, res) => {
  noStore(res);
  const id = String(req.params.id);
  if (!/^[a-z0-9]{10,40}$/i.test(id)) return res.redirect(302, `${SITE_URL}/cars`);
  const ad = await (await db()).ad
    .update({ where: { id, OR: [{ carId: null }, { car: { status: { in: PUBLIC_STATUSES } } }] }, data: { clicks: { increment: 1 } }, select: { href: true, car: { select: { slug: true } } } })
    .catch(() => null);
  const target = ad?.href && isSafeAdHref(ad.href) ? ad.href : ad?.car ? `/cars/${ad.car.slug}` : "/cars";
  res.redirect(302, target.startsWith("/") ? `${SITE_URL}${target}` : target);
}));

/** CSV-safe cell: quotes and neutralises spreadsheet formula injection. */
function cell(v: unknown) {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

app.get("/api/admin/leads-export", h(async (req, res) => {
  noStore(res);
  const user = await getSessionUser();
  if (!user) return res.status(401).send("Please sign in to the admin first.");
  if (!user.perms.leads.export) return res.status(403).send("You do not have permission to export enquiries.");
  const sp = query(req);
  const range = dateRange(readDateFilter(sp));
  const where: Record<string, unknown> = { ...leadScope(user), ...(range ? { createdAt: range } : {}) };
  if (sp.status && (LEAD_STATUSES as readonly string[]).includes(sp.status)) where.status = sp.status;
  if (sp.type && (LEAD_TYPES as readonly string[]).includes(sp.type)) where.type = sp.type;
  if (sp.car && /^[a-z0-9]{10,40}$/i.test(sp.car)) where.carId = sp.car;
  const q = (sp.q || "").slice(0, 60);
  if (q) where.OR = [{ name: { contains: q, mode: "insensitive" } }, { phone: { contains: q, mode: "insensitive" } }, { carLabel: { contains: q, mode: "insensitive" } }];
  const rows = await (await db()).enquiry.findMany({ where, orderBy: { createdAt: "desc" }, take: 20000 });
  const header = ["Date", "Type", "Status", "Name", "Phone", "Email", "City", "Car", "Sell brand", "Sell model", "Sell year", "Sell km", "Message", "Notes"];
  const lines = rows.map((r) =>
    [r.createdAt.toISOString(), r.type, r.status, r.name, r.phone, r.email, r.city, r.carLabel, r.sellBrand, r.sellModel, r.sellYear, r.sellKm, r.message, r.notes]
      .map(cell)
      .join(",")
  );
  await audit(user, "leads.export", `${rows.length} rows`);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="enquiries-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send("\uFEFF" + [header.map(cell).join(","), ...lines].join("\r\n"));
}));

app.get("/api/admin/cars-export", h(async (_req, res) => {
  noStore(res);
  const user = await getSessionUser();
  if (!user) return res.status(401).send("Please sign in to the admin first.");
  if (!user.perms.cars.export) return res.status(403).send("You do not have permission to export cars.");
  const rows = await (await db()).car.findMany({ orderBy: { createdAt: "desc" }, take: 20000, include: { _count: { select: { enquiries: true, images: true } } } });
  const header = ["Added", "Status", "Brand", "Model", "Variant", "Year", "Price", "Old price", "KM", "Fuel", "Transmission", "Body", "Owners", "Colour", "Reg", "Insurance", "Featured", "Views", "Enquiries", "Photos", "Sold on", "Link"];
  const lines = rows.map((c) =>
    [c.createdAt.toISOString(), c.status, c.brand, c.model, c.variant, c.year, c.price, c.oldPrice, c.kmDriven, c.fuel, c.transmission, c.bodyType, c.owners, c.color, c.regState, c.insurance, c.featured ? "Yes" : "", c.views, c._count.enquiries, c._count.images, c.soldAt?.toISOString(), `${SITE_URL}/cars/${c.slug}`]
      .map(cell)
      .join(",")
  );
  await audit(user, "cars.export", `${rows.length} rows`);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="cars-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send("\uFEFF" + [header.map(cell).join(","), ...lines].join("\r\n"));
}));

/** Title, description and photo of one car, for link previews (WhatsApp, Facebook). Used by the Cloudflare worker. */
app.get("/api/meta/car/:slug", h(async (req, res) => {
  const car = await getCarBySlug(String(String(req.params.slug)).slice(0, 120)).catch(() => null);
  res.setHeader("Cache-Control", "public, max-age=300");
  if (!car) return res.status(404).json({ error: "Not found" });
  const title = `${carTitle(car)} for Sale in Nagpur – ${formatPrice(car.price)}`;
  const description = `Buy used ${[carTitle(car), formatKm(car.kmDriven), car.fuel, car.transmission, ownerLabel(car.owners)].filter(Boolean).join(", ")}. Inspected car at ${formatPrice(car.price)} from Cars By Rajat, Nagpur.`;
  res.json({ title, description, image: car.images[0] ? imageUrl(car.images[0].file, 1200) : null, url: `${SITE_URL}/cars/${car.slug}` });
}));

/* ───────────── Sitemap (the worker serves it at the website's /sitemap.xml) ───────────── */

app.get(["/sitemap.xml", "/api/sitemap.xml"], h(async (_req, res) => {
  const now = new Date().toISOString();
  const url = (loc: string, freq: string, priority: number, lastmod?: string) =>
    `<url><loc>${SITE_URL}${loc}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}<changefreq>${freq}</changefreq><priority>${priority}</priority></url>`;
  const parts = [
    url("/", "daily", 1, now),
    url("/cars", "daily", 0.9, now),
    url("/sell-your-car", "monthly", 0.7),
    url("/about", "yearly", 0.5),
    url("/contact", "yearly", 0.6),
    url("/privacy-policy", "yearly", 0.2),
    url("/terms", "yearly", 0.2),
  ];
  try {
    const cars = await (await db()).car.findMany({
      where: { status: { in: PUBLIC_STATUSES } },
      select: { slug: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
      take: 5000,
    });
    for (const c of cars) parts.push(url(`/cars/${encodeURIComponent(c.slug)}`, "weekly", 0.8, c.updatedAt.toISOString()));
  } catch {}
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=900");
  res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${parts.join("")}</urlset>`);
}));

app.use((_req, res) => res.status(404).json({ error: "Not found" }));
app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  const status = (err as { status?: number })?.status;
  if (status && status < 500) return res.status(status).json({ error: "Bad request" });
  void logServerError(err, req.path);
  res.status(500).json({ error: "Something went wrong" });
});

/* ───────────── Start ───────────── */

/** First admin from ADMIN_EMAIL / ADMIN_PASSWORD, only while there are no users. */
async function seedAdmin() {
  const prisma = await db();
  if ((await prisma.user.count()) > 0) return;
  const email = (process.env.ADMIN_EMAIL || "").toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD || "";
  if (!email || password.length < 10) {
    console.warn("[api] No admin yet: set ADMIN_EMAIL and ADMIN_PASSWORD (min 10 characters) and restart.");
    return;
  }
  await prisma.user.create({ data: { name: "Rajat", email, role: "ADMIN", passwordHash: await bcrypt.hash(password, 12) } });
  console.log(`[api] Admin ${email} created.`);
}

await seedAdmin();
const server = app.listen(PORT, () => console.log(`[api] Running on http://localhost:${PORT} (${IS_PROD ? "production" : "development"})`));
server.keepAliveTimeout = 65_000; // longer than Nginx's upstream keepalive
