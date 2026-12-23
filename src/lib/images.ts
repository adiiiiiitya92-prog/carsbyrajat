import "server-only";
import { IMAGE_VERSION_PREFIX, type ImageWidth } from "./format";
import { randomHex } from "./crypto";

const FOLDER = "carsbyrajat";
/** Cloudinary's free plan rejects images over 10 MB. */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

function config() {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const key = process.env.CLOUDINARY_API_KEY?.trim();
  const secret = process.env.CLOUDINARY_API_SECRET?.trim();
  return cloud && key && secret ? { cloud, key, secret } : null;
}

async function call(action: "upload" | "destroy", params: Record<string, string>, file?: Blob) {
  const cfg = config();
  if (!cfg) throw new Error("Photo storage is not set up. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.");
  const signed: Record<string, string> = { ...params, timestamp: String(Math.floor(Date.now() / 1000)) };
  const payload = Object.keys(signed).sort().map((k) => `${k}=${signed[k]}`).join("&");
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(payload + cfg.secret));
  const signature = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");

  const body = new FormData();
  for (const [k, v] of Object.entries(signed)) body.append(k, v);
  body.append("api_key", cfg.key);
  body.append("signature", signature);
  if (file) body.append("file", file, "photo");
  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloud)}/image/${action}`, { method: "POST", body });
  const json = (await res.json().catch(() => null)) as { width?: number; height?: number; error?: { message?: string } } | null;
  if (!res.ok) throw new Error(`Cloudinary ${action} failed (${res.status}): ${json?.error?.message ?? "unknown error"}`);
  return json;
}

/** Delivery URL for one width; Cloudinary makes and caches the resized copy on first view. */
export function cloudinaryUrl(base: string, width: ImageWidth) {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  if (!cloud) return null;
  return `https://res.cloudinary.com/${encodeURIComponent(cloud)}/image/upload/c_limit,w_${width},h_${Math.round((width * 4) / 3)},q_auto,f_webp/${FOLDER}/${base}`;
}

/** Stores one photo, already shrunk to at most 1600px wide by the browser. */
export async function processUpload(photo: File): Promise<{ file: string; width: number; height: number }> {
  if (photo.size > MAX_UPLOAD_BYTES) throw new Error("Photo is larger than 10 MB.");
  const base = `${IMAGE_VERSION_PREFIX}${Date.now().toString(36)}-${randomHex(6)}`;
  const r = await call("upload", { public_id: `${FOLDER}/${base}`, allowed_formats: "webp,jpg,png" }, photo);
  return { file: base, width: r?.width ?? 0, height: r?.height ?? 0 };
}

/** Best effort: a leftover photo must not block saving or deleting a car. */
export async function deleteImageFiles(base: string) {
  if (!/^[a-z0-9-]+$/.test(base) || !config()) return;
  await call("destroy", { public_id: `${FOLDER}/${base}`, invalidate: "true" }).catch((e) => console.error(e));
}
