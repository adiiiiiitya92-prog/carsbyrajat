# Cars By Rajat: deployment guide

Reference for anyone, including coding agents, who changes or deploys this project.

## Rules

1. **Never delete car or lead data.** Do not run `docker compose down -v`, `docker volume rm`, `docker volume prune` or `docker system prune --volumes`. The database lives in the `pgdata` volume.
2. **Back up the database before every VPS update.** The update command below does this.
3. **When a change touches both the API and the website, deploy the API first.** Push the website part only after the new API is confirmed live.
4. **Never commit `.env`, passwords, keys or database backups.** Do not print secret values in logs or chat.
5. Pushing to `main` is a production release of the website (Vercel deploys it). Ask the owner before pushing.

## How it fits together

```
Visitor ──▶ Vercel: website + admin (Next.js)          https://carsbyrajat.com
               │  every database query, over HTTPS with API_SECRET
               ▼
            VPS: Nginx ─▶ Docker "api" ─▶ Docker "db"   https://api.carsbyrajat.com
                                          PostgreSQL 16, not public

Browser ──▶ Cloudinary: car and ad photos (uploaded straight from the admin, served from Cloudinary's CDN)
```

| Part | Runs on | How it updates |
|---|---|---|
| Website and admin (`src/`) | Vercel | Automatically, 1 to 3 minutes after a push to `main` |
| API (`backend/server.mjs`) | VPS, Docker service `api` | **Only when the update command is run on the VPS** |
| Database | VPS, Docker service `db` | Stays in the `pgdata` volume across updates |
| Photos | Cloudinary, folder `carsbyrajat/` | Uploaded by the admin's browser with a signature from the website |

The API is small on purpose: it runs the website's Prisma queries (`POST /rpc`), keeps rate limits (`POST /rate-limit`) and answers `GET /health`. Only callers with `API_SECRET` (the Vercel website) can use it. It refuses raw SQL.

Why this shape: Vercel's free plan has no fixed IPs and short-lived functions, so a database there would need to be open to the internet and would run out of connections. Here PostgreSQL stays private and one API process holds the connections. Photos never pass through Vercel, whose requests stop at 4.5 MB.

## What is used

- **Website:** Next.js 15 (App Router), React 19, Tailwind CSS 4, Prisma client (types and local development)
- **API:** Node 22, plain `node:http`, Prisma 6, PostgreSQL 16
- **Login:** signed session cookie (`AUTH_SECRET`), checked against the database on every request; bcrypt passwords
- **Photos:** Cloudinary signed uploads from the browser; the website resizes each photo to at most 1600 px first
- **Hosting:** Vercel (website), Docker Compose + Nginx + Certbot on the VPS (API and database)

## First setup

### 1. VPS (API and database)

Needs Docker with Compose, Nginx, Certbot, and a DNS **A record** `api.carsbyrajat.com` → the VPS IP.
If the VPS already runs other sites (for example on port 3001), nothing clashes: this uses port 3010 on 127.0.0.1 only and its own Nginx file.

```bash
git clone https://github.com/adiiiiiitya92-prog/carsbyrajat.git /root/carsbyrajat
cd /root/carsbyrajat
bash scripts/setup-env.sh                       # asks for the first admin; prints API_SECRET
bash scripts/deploy-vps.sh api.carsbyrajat.com
curl -s https://api.carsbyrajat.com/health      # {"ok":true,...}
```

Nightly backup, last 14 kept (`crontab -e`):

```
0 3 * * * bash /root/carsbyrajat/scripts/backup-db.sh >> /root/carsbyrajat-backups/backup.log 2>&1
```

Copy `/root/carsbyrajat-backups` off the server now and then (for example to Google Drive).

### 2. Cloudinary

Free account at cloudinary.com → Settings → API Keys: note the **cloud name**, **API key** and **API secret**.

### 3. Vercel (website)

vercel.com → Add New → Project → import this GitHub repository. Framework: Next.js (detected). Build command: default (`npm run build`).

Project → Settings → Environment Variables (Production):

| Name | Value |
|---|---|
| `API_URL` | `https://api.carsbyrajat.com` |
| `API_SECRET` | the value `setup-env.sh` printed (same as in the VPS `.env`) |
| `AUTH_SECRET` | `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `NEXT_PUBLIC_SITE_URL` | `https://carsbyrajat.com` (first deploy: the `*.vercel.app` address) |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret |
| `NEXT_PUBLIC_GA_ID` | optional, Google Analytics 4 id |

Do **not** set `DATABASE_URL` on Vercel. `NEXT_PUBLIC_` values are built into the website: redeploy after changing them.

`vercel.json` runs the website's functions in Mumbai (`bom1`). Keep it next to the VPS: every page asks the API several times, so distance adds up. If the VPS is elsewhere (for example Frankfurt `fra1`), change it.

### 4. Domain

Vercel → Project → Settings → Domains → add `carsbyrajat.com` and `www.carsbyrajat.com`, then create the DNS records Vercel shows. Keep the `api` A record pointing to the VPS. Copy any existing email (MX/TXT) records before changing nameservers.

### 5. Check

- `https://carsbyrajat.com/api/health` → `{"ok":true}` (website reaches the API)
- `https://carsbyrajat.com/admin/login` → sign in with the first admin, change the password, add a car with photos

## Update the API on the VPS

Commit and push the change to `main` first. Then, on the VPS:

```bash
cd /root/carsbyrajat && bash scripts/backup-db.sh && git pull origin main && docker compose build api && docker compose run --rm api npx prisma db push --skip-generate && docker compose up -d api && sleep 5 && docker compose logs --tail 15 api
```

It backs up the database, pulls the code, builds the API image, updates the tables, then restarts only the API. If a step before the restart fails, the old version keeps running.

`prisma db push` stops with a warning if a schema change would delete data. Do not add `--accept-data-loss` without the owner's approval and a fresh backup.

### Check it

```bash
cd /root/carsbyrajat
git log --oneline -1                                   # the commit you expect
ls -lh /root/carsbyrajat-backups | tail -2             # newest backup is not 0 bytes
docker compose ps                                      # api and db are up (healthy)
curl -s https://api.carsbyrajat.com/health             # startedAt is the time of this deploy
```

The log should end with `[api] Running on http://localhost:3010 (production)`.

## Update the website

```bash
npx tsc --noEmit
npm run build
git push origin main
```

## Settings on the VPS

In `/root/carsbyrajat/.env`, not in git. Names only:

| Name | Purpose |
|---|---|
| `DB_PASSWORD` | Database password. Hex only (it goes inside a URL). Set once by `setup-env.sh` |
| `API_SECRET` | Shared with Vercel. Changing it needs the same change on Vercel, then a Vercel redeploy |
| `API_PORT` | Port on 127.0.0.1, 3010 by default (Nginx points there) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First admin only, created while there are no users. Later changes happen in the admin |

After editing `.env`, run `docker compose up -d api`. A plain `restart` does not load new values.

Do not change `DB_PASSWORD` by editing `.env` alone: PostgreSQL keeps the password from its first start.

## If something goes wrong

| Problem | What to do |
|---|---|
| Website shows errors, `/api/health` says `{"ok":false}` | `curl -s https://api.carsbyrajat.com/health` on any machine; on the VPS `docker compose logs --tail 100 api` |
| API log says `Unauthorized` / website log says `Database API answered 401` | `API_SECRET` differs between Vercel and the VPS `.env` |
| 502 from the API address | `docker compose ps`, then `nginx -t` |
| Photo upload fails in the admin | Check the three Cloudinary settings on Vercel; the error text from Cloudinary is shown in the admin |
| Pages are slow | Vercel function region (`vercel.json`) far from the VPS |
| `git pull` refuses because of local changes | Run `git status` and `git diff` and show the owner. Do not use `git reset --hard` |

Restore a backup (replaces everything newer, so only with the owner's clear approval):

```bash
cd /root/carsbyrajat
gunzip -c /root/carsbyrajat-backups/carsbyrajat-<date>.sql.gz | docker compose exec -T db psql -U carsbyrajat -d carsbyrajat
```

(Restore into an empty database: stop the API, drop and recreate the `public` schema first.)

To go back to an earlier API version: `git checkout <last-good-commit> && docker compose up -d --build api`, then `git checkout main` before the next deploy.

## Local development

PostgreSQL on your PC, no API needed:

```bash
npm install
cp .env.example .env    # leave API_URL empty; set DATABASE_URL, AUTH_SECRET, SEED_ADMIN_*, Cloudinary values
npx prisma db push
npm run db:seed
npm run dev             # http://localhost:3000
```

To run it the production way: `npm run api` (with `DATABASE_URL` and `API_SECRET` set) and start the website with `API_URL=http://127.0.0.1:3010`.

## Notes for code changes

- On Vercel, `db()` (`src/lib/db.ts`) returns a client that sends each query to the API. Prisma calls work as usual, with one limit: **no interactive transactions** (`$transaction(async (tx) => …)`). Use the array form `$transaction([...])`; it runs as one database transaction on the API. To create rows that refer to each other inside one batch, choose the id first (see `saveCar`).
- Only `findUnique`, `findFirst`, `findMany` (and their `OrThrow` forms), `create`, `createMany`, `update`, `updateMany`, `upsert`, `delete`, `deleteMany`, `count`, `aggregate` and `groupBy` are allowed. No raw SQL.
- Text search uses `mode: "insensitive"` (PostgreSQL `contains` is case-sensitive).
- Rate limits go through `rateLimit()` in `src/lib/rate-limit.ts`, which uses the API in production. Always `await` it.
- Photo URLs come from `imageUrl()` / `imageSrcSet()` in `src/lib/format.ts`, straight to Cloudinary. Uploads use `uploadPhotos()` with the `getUploadTickets` server action.
- The API image contains only `backend/` and `prisma/schema.prisma`. A new API package goes in `backend/package.json`.
