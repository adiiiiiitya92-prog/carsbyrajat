import "server-only";
import { IMAGE_VERSION_PREFIX } from "./format";
import { randomHex } from "./crypto";

/* Photos live on Cloudinary under carsbyrajat/<base>. The browser uploads them straight to Cloudinary
 * with a signature made here, so photo bytes never pass through Vercel (its requests stop at 4.5 MB). */

export const PHOTO_FOLDER = "carsbyrajat";
const ALLOWED_FORMATS = "webp,jpg,png";

/** Names this site gives photos: v2-<time>-<12 hex>. */
export const isPhotoBase = (s: unknown): s is string => typeof s === "string" && /^v2-[a-z0-9]{6,12}-[0-9a-f]{12}$/.test(s);

function config() {
  const cloud = (process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME)?.trim();
  const key = process.env.CLOUDINARY_API_KEY?.trim();
  const secret = process.env.CLOUDINARY_API_SECRET?.trim();
  return cloud && key && secret ? { cloud, key, secret } : null;
}

async function sign(params: Record<string, string>, secret: string) {
  const payload = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("&");
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(payload + secret));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export type UploadTicket = { base: string; fields: Record<string, string> };

/** One signed upload form per photo; each is valid for about an hour (Cloudinary's rule). */
export async function createUploadTickets(count: number): Promise<{ url: string; tickets: UploadTicket[] }> {
  const cfg = config();
  if (!cfg) throw new Error("Photo storage is not set up. Add the Cloudinary settings on Vercel.");
  const timestamp = String(Math.floor(Date.now() / 1000));
  const tickets = await Promise.all(
    Array.from({ length: count }, async () => {
      const base = `${IMAGE_VERSION_PREFIX}${Date.now().toString(36)}-${randomHex(6)}`;
      const params = { allowed_formats: ALLOWED_FORMATS, public_id: `${PHOTO_FOLDER}/${base}`, timestamp };
      return { base, fields: { ...params, api_key: cfg.key, signature: await sign(params, cfg.secret) } };
    })
  );
  return { url: `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloud)}/image/upload`, tickets };
}

/** Best effort: a leftover photo must not block saving or deleting a car. */
export async function deleteImageFiles(base: string) {
  const cfg = config();
  if (!/^[a-z0-9-]+$/.test(base) || !cfg) return;
  const params = { invalidate: "true", public_id: `${PHOTO_FOLDER}/${base}`, timestamp: String(Math.floor(Date.now() / 1000)) };
  const body = new FormData();
  for (const [k, v] of Object.entries(params)) body.append(k, v);
  body.append("api_key", cfg.key);
  body.append("signature", await sign(params, cfg.secret));
  try {
    const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloud)}/image/destroy`, { method: "POST", body });
    if (!res.ok) console.error(`Cloudinary destroy ${base} failed (${res.status})`);
  } catch (err) {
    console.error(err);
  }
}
