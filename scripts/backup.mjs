// Daily PostgreSQL backup on the VPS (photos live on Cloudinary, which keeps its own copies).
// Needs pg_dump (apt install postgresql-client). Keeps the last 14 dumps.
// Cron:  0 3 * * *  cd /opt/carsbyrajat && node scripts/backup.mjs >> backups/backup.log 2>&1
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

if (fs.existsSync(".env")) {
  for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)="?(.*?)"?$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const KEEP = 14;
const root = path.resolve(process.env.BACKUP_DIR || "backups");
fs.mkdirSync(root, { recursive: true });
const file = path.join(root, `carsbyrajat-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}.dump`);

// Pass the URL through the environment, not the command line, so the password never shows in `ps`.
const code = await new Promise((resolve) => {
  const p = spawn("pg_dump", ["--format=custom", "--no-owner", `--file=${file}`], {
    stdio: "inherit",
    env: { ...process.env, PGDATABASE: process.env.DATABASE_URL },
  });
  p.on("error", (e) => (console.error(e.message), resolve(1)));
  p.on("close", resolve);
});
if (code !== 0) {
  fs.rmSync(file, { force: true });
  console.error("pg_dump failed");
  process.exit(1);
}

const dumps = fs.readdirSync(root).filter((f) => /^carsbyrajat-.*\.dump$/.test(f)).sort();
for (const old of dumps.slice(0, Math.max(0, dumps.length - KEEP))) fs.rmSync(path.join(root, old));
console.log(`Backup written to ${file} (${(fs.statSync(file).size / 1024).toFixed(0)} KB)`);
