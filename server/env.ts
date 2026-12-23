/**
 * Read settings before any other module loads (imported first by index.ts).
 * CLOUDINARY_URL (cloudinary://<key>:<secret>@<cloud>) fills in the three Cloudinary values.
 */
const url = process.env.CLOUDINARY_URL?.trim();
if (url) {
  const m = /^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/.exec(url);
  if (m) {
    process.env.CLOUDINARY_API_KEY ||= decodeURIComponent(m[1]);
    process.env.CLOUDINARY_API_SECRET ||= decodeURIComponent(m[2]);
    process.env.CLOUDINARY_CLOUD_NAME ||= m[3].replace(/\/.*$/, "");
  } else {
    console.error("[api] CLOUDINARY_URL must look like cloudinary://<api_key>:<api_secret>@<cloud_name>");
  }
}

const isProd = process.env.NODE_ENV === "production";
const secret = process.env.AUTH_SECRET || "";
if (secret.length < 32) {
  if (isProd) {
    console.error("[api] AUTH_SECRET must be at least 32 characters. Run scripts/setup-env.sh on the VPS.");
    process.exit(1);
  }
  console.warn("[api] AUTH_SECRET is missing or short: admin login is off until it is set.");
}
if (!process.env.DATABASE_URL) {
  console.error("[api] DATABASE_URL is not set.");
  process.exit(1);
}

export const PORT = Number(process.env.PORT || 3010);
export const IS_PROD = isProd;

/** Website addresses allowed to call the API with cookies (comma-separated), e.g. https://carsbyrajat.com,https://www.carsbyrajat.com */
export const ALLOWED_ORIGINS = new Set(
  (process.env.CORS_ORIGIN || "")
    .split(",")
    .map((s) => s.trim().replace(/\/$/, ""))
    .filter(Boolean)
);
if (isProd && ALLOWED_ORIGINS.size === 0) {
  console.error("[api] Set CORS_ORIGIN to the website address, e.g. https://carsbyrajat.com");
  process.exit(1);
}

/** Public website address, for links in the sitemap and in ad redirects. Defaults to the first CORS origin. */
process.env.SITE_URL ||= [...ALLOWED_ORIGINS][0] || "http://localhost:5173";
