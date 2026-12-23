# Cars By Rajat — Website + Admin Dashboard

Premium used-car dealer website for **Cars By Rajat (Nagpur)** with a full admin dashboard.

- **Public site:** home (hero, quick search, featured cars, budget/type browse, why us, sell CTA, Instagram, enquiry, FAQ), car listing with filters, car detail with gallery + EMI + enquiry, Sell Your Car, About, Contact, Privacy Policy, Terms, custom 404.
- **Enquiry flow:** user picks the car from a dropdown (or "help me choose"), enters name + mobile, done. After submit they can continue on WhatsApp with a pre-filled message.
- **Admin (`/admin`):** dashboard (KPIs, 30-day enquiry chart, lead pipeline, most-viewed cars), cars (add / edit / photos / reorder / cover / status / featured / delete), enquiries (status, notes, call/WhatsApp buttons, CSV export), site settings (phone, WhatsApp, email, address, map, hours, Instagram), team & roles, password change, error monitoring + audit log.

Stack: React 19 + Vite + React Router · Tailwind CSS 4 (website and admin) · Node 22 + Express + Prisma + PostgreSQL (API) · Cloudinary (photos).

Hosting: website on **Cloudflare** (free static hosting + a tiny worker), API + PostgreSQL on a **VPS** (Docker), photos on **Cloudinary**.
Everything about setting it up and updating it is in **[DEPLOYMENT.md](DEPLOYMENT.md)**.

---

## Run locally

Needs Node 22 and a PostgreSQL database.

```bash
npm install
cp .env.example .env        # set DATABASE_URL, AUTH_SECRET, ADMIN_EMAIL/ADMIN_PASSWORD, CLOUDINARY_URL, VITE_CLOUDINARY_CLOUD_NAME
npx prisma db push
npm run dev:api             # API on http://localhost:3010 (creates the first admin from ADMIN_EMAIL / ADMIN_PASSWORD)
npm run dev                 # website on http://localhost:5173 (admin at /admin)
```

Add vehicles through the admin panel at `/admin/cars/new`.

---

## Security built in

- Admin auth: bcrypt (cost 12) passwords, signed httpOnly session cookie (12 h), instant session revocation (disable user / change password), login rate limit (5 per email / 10 per IP per 15 min), audit log.
- Roles: **Admin** (everything) and **Editor** (cars + enquiries; no settings, users or deletions). Checked by the API on every action and page, not just in the UI.
- CSRF: the API accepts changes only from the website's own address (`Origin` checked against `CORS_ORIGIN`); the cookie is httpOnly, Secure and `SameSite=Lax`.
- XSS: React escaping everywhere, strict Content-Security-Policy, JSON-LD escaped.
- SQL injection: all queries go through Prisma (parameterised). PostgreSQL is not reachable from the internet; only the API on the same server talks to it.
- Uploads: each photo is re-drawn in the browser (EXIF and location stripped, max 1600 px), then sent straight to Cloudinary with a short-lived signature from the server; only admins get signatures, and only names the server issued are saved.
- Spam: honeypot field, minimum fill time, per-IP rate limit, duplicate-submit guard.
- Headers: CSP, HSTS (when https), X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy. `/admin` and `/api` are `noindex`.
- Secrets only in the VPS `.env` (git-ignored). The website build holds only public values (API address, Cloudinary cloud name, GA id).
- Errors: server errors (`instrumentation.ts`) and browser errors are stored and visible in **Admin → Errors & activity**.

## Before going live — checklist

- [ ] Set the real domain in `NEXT_PUBLIC_SITE_URL`, rebuild.
- [ ] Admin → Site settings: confirm phone/WhatsApp, add **email, full showroom address, Google Maps link, working hours** (these were not publicly available, so they are hidden until you fill them).
- [ ] Change the admin password (Admin → My account) and add team members as Editors.
- [ ] Add real cars with photos.
- [ ] Create a GA4 property, put the ID in `NEXT_PUBLIC_GA_ID`, rebuild.
- [ ] Google Search Console: verify the domain and submit `https://yourdomain.com/sitemap.xml`.
- [ ] Set up the daily backup cron on the VPS (`scripts/backup-db.sh`) and an off-server copy.
- [ ] Have the Privacy Policy and Terms reviewed by your legal advisor.
