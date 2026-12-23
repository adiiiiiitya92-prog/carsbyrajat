import { AsyncLocalStorage } from "node:async_hooks";
import type { Request, Response } from "express";

/** The request being handled, so library code can read cookies and the client IP without passing them around. */
type Ctx = { req: Request; res: Response; memo: Map<string, unknown> };
const store = new AsyncLocalStorage<Ctx>();

export const runWithCtx = <T>(req: Request, res: Response, fn: () => T) => store.run({ req, res, memo: new Map() }, fn);

export function ctx(): Ctx {
  const c = store.getStore();
  if (!c) throw new Error("No request context");
  return c;
}

/** Thrown by an action to send the browser to another page (like Next.js redirect()). */
export class RedirectSignal extends Error {
  constructor(public to: string) {
    super(`redirect ${to}`);
  }
}
export function redirect(to: string): never {
  throw new RedirectSignal(to);
}

/** Thrown by a page loader when the record does not exist: the website shows its 404 page. */
export class NotFoundSignal extends Error {}
export function notFound(): never {
  throw new NotFoundSignal("not found");
}

export function readCookie(name: string): string | undefined {
  const raw = ctx().req.headers.cookie;
  if (!raw) return undefined;
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(part.slice(i + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

/** Client IP as Nginx saw it. The API listens on 127.0.0.1 only, so X-Real-IP can only come from Nginx. */
export function clientIp() {
  const { req } = ctx();
  const real = req.headers["x-real-ip"];
  return (typeof real === "string" && real) || req.socket.remoteAddress || "unknown";
}
