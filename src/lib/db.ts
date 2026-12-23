import "server-only";
import type { PrismaClient } from "@prisma/client";
import { createRemoteClient } from "./remoteDb";

const g = globalThis as unknown as { _prisma?: PrismaClient };

/**
 * Production (Vercel): API_URL + API_SECRET → every query runs on the VPS API, which holds the database.
 * Local development: DATABASE_URL → straight to PostgreSQL, no API needed.
 */
export async function db(): Promise<PrismaClient> {
  if (g._prisma) return g._prisma;
  if (process.env.API_URL) return (g._prisma = createRemoteClient());
  if (!process.env.DATABASE_URL) throw new Error("Set API_URL and API_SECRET (production) or DATABASE_URL (local development)");
  const { PrismaClient } = await import("@prisma/client");
  return (g._prisma = new PrismaClient());
}
