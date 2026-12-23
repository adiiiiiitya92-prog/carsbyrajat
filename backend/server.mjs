// Cars By Rajat API: the only thing that talks to PostgreSQL.
// The website (Vercel) sends it database calls over HTTPS with a shared secret; browsers never call it.
//
//   GET  /health      → {"ok":true,...} when the database answers
//   POST /rpc         → { model, method, args } or { batch: [...] } (one transaction)
//   POST /rate-limit  → { key, limit, windowMs } → { ok, retryAfter }
import http from "node:http";
import { timingSafeEqual } from "node:crypto";
import { Prisma, PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const PORT = Number(process.env.PORT) || 3010;
const SECRET = process.env.API_SECRET || "";
const MAX_BODY = 2 * 1024 * 1024;
const startedAt = new Date().toISOString();

if (SECRET.length < 32) {
  console.error("[api] API_SECRET must be at least 32 characters. Refusing to start.");
  process.exit(1);
}

const prisma = new PrismaClient();

// Models come from the schema; raw SQL and other $-methods are never reachable.
const MODELS = new Set(Prisma.dmmf.datamodel.models.map((m) => m.name[0].toLowerCase() + m.name.slice(1)));
const METHODS = new Set([
  "findUnique", "findUniqueOrThrow", "findFirst", "findFirstOrThrow", "findMany",
  "create", "createMany", "update", "updateMany", "upsert", "delete", "deleteMany",
  "count", "aggregate", "groupBy",
]);

/* Dates travel as {"$date": "..."} so both sides get real Date objects back. */
const revive = (_k, v) => (v && typeof v === "object" && typeof v.$date === "string" && Object.keys(v).length === 1 ? new Date(v.$date) : v);
function encode(value) {
  return JSON.stringify(value, function (k, v) {
    const raw = this[k];
    return raw instanceof Date ? { $date: raw.toISOString() } : v;
  });
}

function op({ model, method, args } = {}) {
  if (!MODELS.has(model) || !METHODS.has(method)) {
    throw Object.assign(new Error(`Not allowed: ${model}.${method}`), { status: 400 });
  }
  return prisma[model][method](args ?? undefined);
}

const authorized = (req) => {
  const given = Buffer.from(String(req.headers.authorization || ""));
  const expected = Buffer.from(`Bearer ${SECRET}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
};

/* One process on the VPS, so an in-memory window is shared by every website request. */
const buckets = new Map();
function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    if (buckets.size > 50000) for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
    return { ok: true, retryAfter: 0 };
  }
  b.count++;
  return { ok: b.count <= limit, retryAfter: Math.ceil((b.reset - now) / 1000) };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error("Request too large"), { status: 413 }));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/health") {
      await prisma.$queryRaw`SELECT 1`;
      return send(res, 200, { ok: true, startedAt });
    }
    if (req.method !== "POST" || !["/rpc", "/rate-limit"].includes(req.url)) return send(res, 404, { error: "Not found" });
    if (!authorized(req)) return send(res, 401, { error: "Unauthorized" });

    const body = JSON.parse(await readBody(req), revive);
    if (req.url === "/rate-limit") {
      const { key, limit, windowMs } = body;
      if (typeof key !== "string" || !Number.isFinite(limit) || !Number.isFinite(windowMs)) return send(res, 400, { error: "Bad request" });
      return send(res, 200, rateLimit(key.slice(0, 200), limit, windowMs));
    }
    const result = Array.isArray(body.batch) ? await prisma.$transaction(body.batch.map(op)) : await op(body);
    return send(res, 200, encode({ result: result ?? null }));
  } catch (err) {
    const known = err instanceof Prisma.PrismaClientKnownRequestError;
    const status = err.status || (known || err instanceof Prisma.PrismaClientValidationError ? 400 : 500);
    if (status >= 500) console.error("[api]", err);
    return send(res, status, { error: { name: err.name, code: err.code, meta: known ? err.meta : undefined, message: String(err.message || err).slice(0, 2000) } });
  }
});

/** First admin from ADMIN_EMAIL / ADMIN_PASSWORD, only while there are no users. */
async function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || "").toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD || "";
  if ((await prisma.user.count()) > 0) return;
  if (!email || password.length < 10) {
    console.warn("[api] No admin yet: set ADMIN_EMAIL and ADMIN_PASSWORD (min 10 characters) and restart.");
    return;
  }
  await prisma.user.create({ data: { name: "Rajat", email, role: "ADMIN", passwordHash: await bcrypt.hash(password, 12) } });
  console.log(`[api] Created admin ${email}`);
}

await prisma.$connect();
await seedAdmin();
server.keepAliveTimeout = 65_000; // longer than Nginx's upstream keepalive
server.listen(PORT, () => console.log(`[api] Running on http://localhost:${PORT} (${process.env.NODE_ENV || "development"})`));

const stop = async () => {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
};
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
