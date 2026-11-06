// Daily backup: consistent SQLite snapshot (VACUUM INTO) + uploaded photos.
// Keeps the last 14 backups. Schedule with cron:  0 3 * * *  cd /var/www/carsbyrajat && npm run backup
// Copy the backups folder off-server too (e.g. rclone to Google Drive / S3).
import { PrismaClient } from "@prisma/client";
import fs from "node:fs/promises";
import path from "node:path";

if (await fs.stat(".env").catch(() => null)) {
  for (const line of (await fs.readFile(".env", "utf8")).split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)="?(.*?)"?$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const KEEP = 14;
const root = path.resolve("backups");
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const dir = path.join(root, stamp);
await fs.mkdir(dir, { recursive: true });

const prisma = new PrismaClient();
const dbFile = path.join(dir, "carsbyrajat.db").replace(/\\/g, "/").replace(/'/g, "''");
await prisma.$executeRawUnsafe(`VACUUM INTO '${dbFile}'`);
await prisma.$disconnect();

const uploads = path.resolve(process.env.UPLOAD_DIR || "./storage/uploads");
await fs.cp(uploads, path.join(dir, "uploads"), { recursive: true }).catch(() => {});

const all = (await fs.readdir(root)).sort();
for (const old of all.slice(0, Math.max(0, all.length - KEEP))) await fs.rm(path.join(root, old), { recursive: true, force: true });
console.log(`Backup written to ${dir}`);
