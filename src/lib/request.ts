import "server-only";
import { headers } from "next/headers";
import { createHash } from "node:crypto";
import { SITE_URL } from "./site";

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "unknown").trim();
}

export function hashIp(ip: string) {
  return createHash("sha256")
    .update(ip + (process.env.AUTH_SECRET || ""))
    .digest("hex")
    .slice(0, 32);
}

/** CSRF defence for route handlers: mutating requests must carry a same-origin Origin header. */
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  try {
    return new URL(origin).host === host || origin === SITE_URL;
  } catch {
    return false;
  }
}
