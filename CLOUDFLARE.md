# Cloudflare par deploy (website) + Cloudinary (photos) + VPS PostgreSQL (database)

```
Visitor → Cloudflare Workers (Next.js site, admin)
             ├── Hyperdrive → PostgreSQL on the VPS (cars, leads, admin users)
             └── /media/... → 302 → Cloudinary (photos, resized on the fly)
```

Workers Paid plan ($5/month) lo. Free plan mein ek request ko sirf 10 ms CPU milta hai:
admin login ka password check usse zyada leta hai, aur site ka bundle (gzip ~3 MB) free plan ki limit ke bilkul paas hai.

---

## 1. VPS par PostgreSQL

```bash
sudo apt update && sudo apt install -y postgresql postgresql-client
sudo -u postgres psql
```

```sql
CREATE USER carsbyrajat WITH PASSWORD 'LAMBA_RANDOM_PASSWORD';
CREATE DATABASE carsbyrajat OWNER carsbyrajat;
\q
```

Hyperdrive Cloudflare se internet ke raste database tak aata hai, isliye Postgres ko bahar se connect hone do,
**sirf SSL ke saath**:

- `/etc/postgresql/<version>/main/postgresql.conf`: `listen_addresses = '*'` aur `ssl = on`
  (Ubuntu ka Postgres self-signed certificate ke saath SSL pehle se on rakhta hai).
- `/etc/postgresql/<version>/main/pg_hba.conf` ke end mein:
  ```
  hostssl carsbyrajat carsbyrajat 0.0.0.0/0 scram-sha-256
  ```
- `sudo systemctl restart postgresql` aur firewall mein port khol do: `sudo ufw allow 5432/tcp`

> Zyada safe tareeka: port 5432 band rakho aur Cloudflare Tunnel se Hyperdrive jodo
> (Cloudflare docs: "Hyperdrive → Connect to a private database using Tunnel").

Connection string (aage kaam aayegi):
```
postgresql://carsbyrajat:LAMBA_RANDOM_PASSWORD@VPS_IP:5432/carsbyrajat?sslmode=require
```

## 2. Tables aur pehla admin (apne PC se, ek baar)

Project ki `.env` mein `DATABASE_URL` (upar wali string), `SEED_ADMIN_EMAIL` aur `SEED_ADMIN_PASSWORD` (kam se kam 10 characters) daalo, phir:

```bash
npm run db:push   # tables banata hai
npm run db:seed   # pehla admin banata hai
```

## 3. Cloudinary

cloudinary.com par free account banao → Settings → API Keys. Teen cheezein chahiye:
`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
Photos `carsbyrajat/` folder mein jaati hain. Free plan 10 MB tak ki photo leta hai;
admin panel upload se pehle photo ko browser mein hi chhota (1600px) kar deta hai.

## 4. Hyperdrive

```bash
npx wrangler login
npx wrangler hyperdrive create carsbyrajat-db --connection-string="postgresql://carsbyrajat:PASSWORD@VPS_IP:5432/carsbyrajat?sslmode=require"
```

Jo `id` milegi, use `wrangler.toml` mein `PUT_YOUR_HYPERDRIVE_ID_HERE` ki jagah daalo aur commit karo.
(Ye id secret nahi hai; password Hyperdrive ke andar Cloudflare par rehta hai.)

## 5. Worker banao (GitHub se)

Cloudflare dashboard → Workers & Pages → Create → Import a repository → ye repo.

| Setting | Value |
|---|---|
| Project name | `carsbyrajatwebsite` (wrangler.toml ke `name` jaisa) |
| Build command | `npm run build:cf` |
| Deploy command | `npm run deploy:cf` |

Settings → Variables and Secrets mein (type **Secret**, build aur runtime dono ke liye):

| Name | Value |
|---|---|
| `AUTH_SECRET` | `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `NEXT_PUBLIC_SITE_URL` | pehle `https://carsbyrajatwebsite.<account>.workers.dev`, domain judne ke baad `https://carsbyrajat.com` |
| `CLOUDINARY_CLOUD_NAME` | step 3 se |
| `CLOUDINARY_API_KEY` | step 3 se |
| `CLOUDINARY_API_SECRET` | step 3 se |
| `NEXT_PUBLIC_GA_ID` | (optional) Google Analytics id |

`DATABASE_URL` Worker mein **mat daalna**: wahan database Hyperdrive se judta hai.
`NEXT_PUBLIC_*` values build ke waqt code mein jaati hain, isliye unhe badalne ke baad dobara deploy karo.

## 6. Check

- `https://<worker-link>/api/health` → `{"ok":true}` (database juda hai)
- `/admin/login` se login, ek car photo ke saath add karo, site par photo dikhni chahiye.

## 7. Domain

Workers → carsbyrajatwebsite → Settings → Domains & Routes → Add custom domain → `carsbyrajat.com` (aur `www`).
Domain ka DNS Cloudflare par hona chahiye. Nameserver badalne se pehle purane DNS ke **MX/TXT records** (email) Cloudflare mein copy kar lo.
Phir `NEXT_PUBLIC_SITE_URL` ko `https://carsbyrajat.com` karke redeploy.

## Backup (VPS par)

```bash
# .env mein DATABASE_URL ho; roz raat 3 baje, last 14 dumps rakhta hai
0 3 * * * cd /opt/carsbyrajat && node scripts/backup.mjs >> backups/backup.log 2>&1
```
Restore: `pg_restore --clean --no-owner -d "$DATABASE_URL" backups/carsbyrajat-<date>.dump`

## Local par chalana

`.env` mein `DATABASE_URL` (local ya VPS Postgres) aur Cloudinary keys daalo, phir `npm run dev`.
Cloudflare jaisa test: `.dev.vars` mein `AUTH_SECRET` aur Cloudinary keys, `wrangler.toml` ka `localConnectionString` apne local Postgres par, phir `npm run build:cf && npm run preview:cf`.
