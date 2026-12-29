# Cars By Rajat: deployment guide

Reference for anyone, including coding agents, who changes or deploys this project.

## Rules

1. **Never delete car or lead data.** Do not run `docker compose down -v`, `docker volume rm`, `docker volume prune` or `docker system prune --volumes`. The database lives in the `pgdata` volume.
2. **Back up the database before every VPS update.** The update command below does this.
3. **When a change touches both the API and the website, deploy the API first.** Push the website part only after the new API is confirmed live.
4. **Never commit `.env`, passwords, keys or database backups.** Do not print secret values in logs or chat.
5. Pushing to `main` is a production release of the website (Cloudflare builds it). Ask the owner before pushing.

## How it fits together

```
Visitor ──▶ Cloudflare: website + admin (React, static files)       https://carsbyrajat.com
               │  the browser calls the API with fetch (login cookie, CORS)
               ▼
            VPS: Nginx ─▶ Docker "api" ─▶ Docker "db"               https://api.carsbyrajat.com
                 (Express)                PostgreSQL 16, not public

Browser ──▶ Cloudinary: car and ad photos (uploaded straight from the admin, served from Cloudinary's CDN)
```

| Part | Runs on | How it updates |
|---|---|---|
| Website and admin (`src/`) | Cloudflare Workers static assets | Automatically, about 1 minute after a push to `main` |
| Link previews, sitemap, robots (`worker/index.ts`) | Cloudflare, same deploy | With the website |
| API (`server/`) | VPS, Docker service `api` | **Only when the update command is run on the VPS** |
| Database | VPS, Docker service `db` | Stays in the `pgdata` volume across updates |
| Photos | Cloudinary, folder `carsbyrajat/` | Uploaded by the admin's browser with a signature from the API |

The website is plain files (`dist/`): Cloudflare serves them from its CDN for free, with no limit on visits. Every page asks the API for its data (`GET /api/page/<name>`); every form and admin button calls `POST /api/action/<name>`. The worker runs only for `/cars/<slug>`, `/sitemap.xml` and `/robots.txt`: it writes the car's title, description and photo into the page so WhatsApp and Facebook previews show the car.

**The website and the API must share one parent domain** (`carsbyrajat.com` and `api.carsbyrajat.com`). The login cookie is `SameSite=Lax`, so the admin cannot sign in from a `*.workers.dev` address against `api.carsbyrajat.com`.

## What is used

- **Website:** React 19, Vite, React Router 7, Tailwind CSS 4, framer-motion; jsPDF loads only when a visitor makes a PDF
- **API:** Node 22, Express 5, Prisma 6 (run with `tsx`, no build step), PostgreSQL 16
- **Login:** signed session cookie (`AUTH_SECRET`), checked against the database on every request; bcrypt passwords
- **Photos:** Cloudinary signed uploads from the browser; the website resizes each photo to at most 1600 px first
- **Hosting:** Cloudflare Workers (static assets + worker), Docker Compose + Nginx + Certbot on the VPS

## First setup

### 1. Cloudinary

Free account at cloudinary.com → Dashboard → API Keys. Note the **cloud name** and copy the **API environment variable** (`cloudinary://<key>:<secret>@<cloud>`).

### 2. VPS (API and database)

Needs Docker with Compose, Nginx, Certbot, and a DNS **A record** `api.carsbyrajat.com` → the VPS IP. In Cloudflare DNS keep that record **DNS only (grey cloud)**: the API reads the visitor IP from Nginx for its rate limits.
If the VPS already runs other sites (for example on port 3001), nothing clashes: this uses port 3010 on 127.0.0.1 only and its own Nginx file.

```bash
git clone https://github.com/adiiiiiitya92-prog/carsbyrajat.git /root/carsbyrajat
cd /root/carsbyrajat
bash scripts/setup-env.sh                       # asks for the website address, Cloudinary URL, first admin
bash scripts/deploy-vps.sh api.carsbyrajat.com
curl -s https://api.carsbyrajat.com/health      # {"ok":true}
```

If you will also open the site as `www.carsbyrajat.com`, add it to `CORS_ORIGIN` in `.env` (comma-separated) and run `docker compose up -d api`.

Nightly backup, last 14 kept (`crontab -e`):

```
0 3 * * * bash /root/carsbyrajat/scripts/backup-db.sh >> /root/carsbyrajat-backups/backup.log 2>&1
```

Copy `/root/carsbyrajat-backups` off the server now and then (for example to Google Drive).

### 3. Cloudflare (website)

The domain's DNS must be on Cloudflare (free plan is enough).

1. `wrangler.json` → `vars.API_URL`: the API address (`https://api.carsbyrajat.com`). Commit it.
2. Cloudflare dashboard → Workers & Pages → Create → Import a repository → this GitHub repository.
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy`
   - Build variables:

| Name | Value |
|---|---|
| `VITE_API_URL` | `https://api.carsbyrajat.com` |
| `VITE_SITE_URL` | `https://carsbyrajat.com` |
| `VITE_CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `VITE_GA_ID` | optional, Google Analytics 4 id |
| `NODE_VERSION` | `22` |

3. The worker → Settings → Domains & Routes → add custom domain `carsbyrajat.com` (and `www.carsbyrajat.com`).
4. SSL/TLS → Edge Certificates → **Always Use HTTPS** on.

`VITE_` values are built into the website files, so they are public. Never put a key or password in a `VITE_` variable. After changing one, redeploy (Deployments → Retry, or push a commit).

Without Git: `npm run build` locally (with the `VITE_` values in `.env`), then `npx wrangler deploy`.

### 4. Check

- `https://carsbyrajat.com` opens and shows the cars; `https://carsbyrajat.com/sitemap.xml` lists them
- `https://carsbyrajat.com/admin/login` → sign in with the first admin, change the password, add a car with photos
- Paste a car link into WhatsApp: the preview shows the car's name, price and photo

## Update the API on the VPS

Commit and push the change to `main` first. Then, on the VPS:

```bash
cd /root/carsbyrajat && bash scripts/backup-db.sh && git pull origin main && docker compose build api && docker compose run --rm api node_modules/.bin/prisma db push --skip-generate && docker compose up -d api && sleep 5 && docker compose logs --tail 15 api
```

It backs up the database, pulls the code, builds the API image, updates the tables, then restarts only the API. If a step before the restart fails, the old version keeps running.

`prisma db push` stops with a warning if a schema change would delete data. Do not add `--accept-data-loss` without the owner's approval and a fresh backup.

### Check it

```bash
cd /root/carsbyrajat
git log --oneline -1                                   # the commit you expect
ls -lh /root/carsbyrajat-backups | tail -2             # newest backup is not 0 bytes
docker compose ps                                      # api and db are up (healthy)
curl -s https://api.carsbyrajat.com/health             # {"ok":true}
```

The log should end with `[api] Running on http://localhost:3010 (production)`.

## Update the website

```bash
npm run build           # type-checks, then builds dist/
git push origin main    # Cloudflare builds and deploys
```

## Settings on the VPS

In `/root/carsbyrajat/.env`, not in git. Names only:

| Name | Purpose |
|---|---|
| `DB_PASSWORD` | Database password. Hex only (it goes inside a URL). Set once by `setup-env.sh` |
| `AUTH_SECRET` | Signs admin logins (min 32 characters). Changing it signs everyone out |
| `CORS_ORIGIN` | Website address(es) allowed to call the API, comma-separated |
| `SITE_URL` | Website address used in the sitemap and ad links (defaults to the first `CORS_ORIGIN`) |
| `CLOUDINARY_URL` | `cloudinary://<key>:<secret>@<cloud>`: photo uploads and deletes |
| `API_PORT` | Port on 127.0.0.1, 3010 by default (Nginx points there) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First admin only, created while there are no users. Later changes happen in the admin |

After editing `.env`, run `docker compose up -d api`. A plain `restart` does not load new values.

Do not change `DB_PASSWORD` by editing `.env` alone: PostgreSQL keeps the password from its first start.

## If something goes wrong

| Problem | What to do |
|---|---|
| Website loads but shows a spinner or "Something went wrong" | `curl -s https://api.carsbyrajat.com/health`; on the VPS `docker compose logs --tail 100 api`. Browser console: a CORS error means `CORS_ORIGIN` does not match the address in the address bar |
| Admin login does nothing / returns to the login page | Website and API not on the same parent domain, or the site was opened over `http://` |
| 502 from the API address | `docker compose ps`, then `nginx -t` |
| Photo upload fails in the admin | Check `CLOUDINARY_URL` on the VPS and `VITE_CLOUDINARY_CLOUD_NAME` on Cloudflare; the error text from Cloudinary is shown in the admin |
| Blocked requests in the browser console (CSP) | The API address in the build (`VITE_API_URL`) is wrong; it is written into `dist/_headers` |
| WhatsApp preview shows the general site picture | `vars.API_URL` in `wrangler.json`; WhatsApp caches previews, test with a new link |
| `git pull` refuses because of local changes | Run `git status` and `git diff` and show the owner. Do not use `git reset --hard` |

Restore a backup (replaces everything newer, so only with the owner's clear approval):

```bash
cd /root/carsbyrajat
gunzip -c /root/carsbyrajat-backups/carsbyrajat-<date>.sql.gz | docker compose exec -T db psql -U carsbyrajat -d carsbyrajat
```

(Restore into an empty database: stop the API, drop and recreate the `public` schema first.)

To go back to an earlier API version: `git checkout <last-good-commit> && docker compose up -d --build api`, then `git checkout main` before the next deploy.

## Local development

```bash
npm install
cp .env.example .env    # DATABASE_URL (local PostgreSQL), AUTH_SECRET, ADMIN_*, CLOUDINARY_URL, VITE_CLOUDINARY_CLOUD_NAME
npx prisma db push
npm run dev:api         # API on :3010 (restarts on changes)
npm run dev             # website on http://localhost:5173; /api is forwarded to :3010
```

## Notes for code changes

- **Page data** lives in `server/loaders.ts`, one function per page. The page reads it with `useLoader("<name>", params)` (`src/lib/loader.ts`). Dates arrive as real `Date` objects again. Admin loaders start with `requireUser()`.
- **Forms and buttons** call the functions in `server/actions/*.ts`. In the website, import them from `@/actions/admin` / `@/actions/enquiry`: same names and arguments (`(prevState, formData)` or plain values), sent to `POST /api/action/<name>`. Every exported function in `server/actions/` can be called by anyone, so each one must check `assertUser()` itself. After an action, the data on screen reloads.
- **Staff permissions** (`src/lib/permissions.ts`): each admin section (cars, placement, ads, enquiries, requirements, follow-ups, settings, activity, dashboard) has view / create / edit / delete per staff member, stored as JSON in `User.permissions` (empty = the standard staff set). Admins always have everything; only admins manage the team and approve deletes. Loaders call `requireCan(section, "view")`, actions `assertCan(section, action)` or `can(user.perms, …)`. A new admin section needs an entry in `SECTIONS` and these checks. A staff delete with "delete needs approval" becomes an `ApprovalRequest`; an admin approves it on `/admin/approvals` and the delete then runs (`DELETERS` in `server/actions/admin.ts`).
- Public data is cached in the API's memory (`server/cache.ts`, `cached()`); a save calls `invalidate("cars" | "settings" | "ads")`.
- `next/link`, `next/navigation`, `next/image` and `next/script` imports still work: `vite.config.ts` points them to small files in `src/shims/`.
- Page title and meta tags: `<Meta title=… description=… canonical=… />` (`src/components/Meta.tsx`).
- Files in `src/lib/` are shared with the API (prices, photo URLs, form checks). They must not use browser-only APIs at import time. The API image contains `server/`, `src/lib/`, `prisma/schema.prisma` and `tsconfig.json`; a new API package goes in **both** `package.json` and `server/package.json`.
- Text search uses `mode: "insensitive"` (PostgreSQL `contains` is case-sensitive).
- Photo URLs come from `imageUrl()` / `imageSrcSet()` in `src/lib/format.ts`, straight to Cloudinary. Uploads use `uploadPhotos()` with the `getUploadTickets` action.
- Search engines: Google runs JavaScript and indexes the pages; the worker adds per-car titles and previews. Pages other than car pages share the default description in `index.html` until JavaScript runs.
