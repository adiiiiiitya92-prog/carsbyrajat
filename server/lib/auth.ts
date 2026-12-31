import { SignJWT, jwtVerify } from "jose";
import { ctx, readCookie } from "../ctx";
import { db } from "./db";
import { can, resolvePermissions, type PermAction, type Permissions, type Section } from "@/lib/permissions";

export const SESSION_COOKIE = "cbr_session";
/* Staff stay signed in: 90 days, renewed (at most once a day) every time the panel is used.
   Logout, a password change or switching the account off still ends the session at once (tokenVersion). */
const MAX_AGE = 60 * 60 * 24 * 90;
const RENEW_AFTER = 60 * 60 * 24;

export function authConfigured() {
  const s = process.env.AUTH_SECRET;
  return !!s && s.length >= 32;
}

function secret() {
  if (!authConfigured()) throw new Error("AUTH_SECRET missing or too short");
  return new TextEncoder().encode(process.env.AUTH_SECRET!);
}

export type Role = "ADMIN" | "EDITOR";
export type SessionUser = { id: string; name: string; email: string; role: Role; perms: Permissions };

/** Secure over HTTPS (production). The website and the API share one parent domain, so SameSite=Lax is enough. */
const cookieOpts = () => ({ httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/" });

export async function createSession(user: { id: string; tokenVersion: number }) {
  const token = await new SignJWT({ v: user.tokenVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  ctx().res.cookie(SESSION_COOKIE, token, { ...cookieOpts(), maxAge: MAX_AGE * 1000 });
}

export async function destroySession() {
  ctx().res.clearCookie(SESSION_COOKIE, cookieOpts());
}

async function readSession(): Promise<SessionUser | null> {
  const token = readCookie(SESSION_COOKIE);
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (!payload.sub) return null;
    const prisma = await db();
    const u = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!u || !u.active || u.tokenVersion !== payload.v) return null;
    if (payload.iat && Date.now() / 1000 - payload.iat > RENEW_AFTER) await createSession(u).catch(() => {});
    return { id: u.id, name: u.name, email: u.email, role: u.role as Role, perms: resolvePermissions(u.role, u.permissions) };
  } catch {
    return null;
  }
}

/** Read once per request. */
export function getSessionUser(): Promise<SessionUser | null> {
  const memo = ctx().memo;
  if (!memo.has("user")) memo.set("user", readSession());
  return memo.get("user") as Promise<SessionUser | null>;
}

export class AuthError extends Error {
  constructor(public code: "UNAUTHORIZED" | "FORBIDDEN") {
    super(code);
  }
}

/** For page loaders: no session → 401 (the website opens the login page); wrong role → 403. */
export async function requireUser(role?: Role) {
  const u = await getSessionUser();
  if (!u) throw new AuthError("UNAUTHORIZED");
  if (role === "ADMIN" && u.role !== "ADMIN") throw new AuthError("FORBIDDEN");
  return u;
}

export async function assertUser(role?: Role) {
  const u = await getSessionUser();
  if (!u) throw new Error("UNAUTHORIZED");
  if (role === "ADMIN" && u.role !== "ADMIN") throw new Error("FORBIDDEN");
  return u;
}

/** For page loaders: the section must allow this action (admins always pass). */
export async function requireCan(section: Section, action: PermAction = "view") {
  const u = await requireUser();
  if (!can(u.perms, section, action)) throw new AuthError("FORBIDDEN");
  return u;
}

/** For actions: the section must allow this action (admins always pass). */
export async function assertCan(section: Section, action: PermAction) {
  const u = await assertUser();
  if (!can(u.perms, section, action)) throw new Error("FORBIDDEN");
  return u;
}

export async function audit(user: Pick<SessionUser, "id" | "email"> | null, action: string, target?: string) {
  try {
    const prisma = await db();
    await prisma.auditLog.create({ data: { userId: user?.id, userEmail: user?.email, action, target } });
  } catch {}
}
