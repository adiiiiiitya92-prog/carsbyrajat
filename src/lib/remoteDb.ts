import "server-only";
import type { PrismaClient } from "@prisma/client";

/* A PrismaClient look-alike that runs every query on the VPS API (backend/server.mjs).
 * `prisma.car.findMany(args)` becomes POST /rpc {model:"car", method:"findMany", args}.
 * `$transaction([...])` sends the calls as one batch, run in one database transaction there.
 * Interactive transactions (`$transaction(async (tx) => ...)`) cannot cross HTTP: use the array form. */

type Call = { model: string; method: string; args?: unknown };

const revive = (_k: string, v: unknown) =>
  v && typeof v === "object" && typeof (v as { $date?: unknown }).$date === "string" && Object.keys(v).length === 1
    ? new Date((v as { $date: string }).$date)
    : v;

function encode(value: unknown) {
  return JSON.stringify(value, function (this: Record<string, unknown>, k, v) {
    const raw = this[k];
    return raw instanceof Date ? { $date: raw.toISOString() } : v;
  });
}

export class RemoteDbError extends Error {
  code?: string;
  meta?: unknown;
  constructor(name: string, message: string, code?: string, meta?: unknown) {
    super(message);
    this.name = name;
    this.code = code;
    this.meta = meta;
  }
}

function config() {
  const url = process.env.API_URL?.replace(/\/$/, "");
  const secret = process.env.API_SECRET;
  if (!url || !secret) throw new Error("API_URL and API_SECRET must be set to reach the database API");
  return { url, secret };
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const { url, secret } = config();
  const res = await fetch(url + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` },
    body: encode(body),
    cache: "no-store",
  });
  const text = await res.text();
  let json: { result?: T; error?: { name?: string; message?: string; code?: string; meta?: unknown } } | T;
  try {
    json = JSON.parse(text, revive);
  } catch {
    throw new RemoteDbError("RemoteDbError", `Database API answered ${res.status}: ${text.slice(0, 200)}`);
  }
  if (!res.ok) {
    const e = (json as { error?: { name?: string; message?: string; code?: string; meta?: unknown } }).error;
    throw new RemoteDbError(e?.name || "RemoteDbError", e?.message || `Database API answered ${res.status}`, e?.code, e?.meta);
  }
  return json as T;
}

/** A pending call: runs once when awaited, or is collected by $transaction([...]). */
class PendingCall implements PromiseLike<unknown> {
  private promise?: Promise<unknown>;
  constructor(readonly call: Call) {}
  private run() {
    return (this.promise ??= apiPost<{ result: unknown }>("/rpc", this.call).then((r) => r.result));
  }
  then<A = unknown, B = never>(ok?: ((v: unknown) => A | PromiseLike<A>) | null, fail?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return this.run().then(ok, fail);
  }
  catch<B = never>(fail?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return this.run().catch(fail);
  }
  finally(fn?: (() => void) | null) {
    return this.run().finally(fn);
  }
}

async function transaction(calls: unknown) {
  if (!Array.isArray(calls) || !calls.every((c) => c instanceof PendingCall)) {
    throw new Error("Remote database: only $transaction([...]) with an array of queries is supported");
  }
  if (!calls.length) return [];
  return (await apiPost<{ result: unknown[] }>("/rpc", { batch: calls.map((c: PendingCall) => c.call) })).result;
}

// `then` must stay undefined: `await db()` would otherwise treat these proxies as promises.
const model = (name: string) =>
  new Proxy({}, { get: (_t, method) => (typeof method !== "string" || method === "then" ? undefined : (args?: unknown) => new PendingCall({ model: name, method, args })) });

export function createRemoteClient(): PrismaClient {
  const models = new Map<string, object>();
  return new Proxy({}, {
    get(_t, prop) {
      if (typeof prop !== "string" || prop === "then") return undefined;
      if (prop === "$transaction") return transaction;
      if (prop === "$connect" || prop === "$disconnect") return async () => {};
      if (prop.startsWith("$")) return () => { throw new Error(`Remote database: ${prop} is not supported`); };
      if (!models.has(prop)) models.set(prop, model(prop));
      return models.get(prop);
    },
  }) as PrismaClient;
}
