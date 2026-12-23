import { PrismaClient } from "@prisma/client";

const g = globalThis as unknown as { _prisma?: PrismaClient };

/** The API owns the database (PostgreSQL on the VPS, DATABASE_URL). */
export async function db(): Promise<PrismaClient> {
  return (g._prisma ??= new PrismaClient());
}
