import { PrismaClient } from "@prisma/client";

const g = globalThis as unknown as { prisma?: PrismaClient; tuned?: boolean };
export const prisma = g.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") g.prisma = prisma;

/** SQLite pragmas for concurrent reads + durability (WAL). Safe to call repeatedly. */
export async function tuneDb() {
  if (g.tuned || !process.env.DATABASE_URL?.startsWith("file:")) return;
  g.tuned = true;
  try {
    await prisma.$queryRawUnsafe("PRAGMA journal_mode=WAL;");
    await prisma.$queryRawUnsafe("PRAGMA busy_timeout=5000;");
  } catch {}
}
