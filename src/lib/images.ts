import "server-only";
import sharp from "sharp";
import path from "node:path";
import fs from "node:fs/promises";
import { randomBytes } from "node:crypto";

export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || "./storage/uploads");
export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024; // 12 MB per photo (before compression)
const ALLOWED = new Set(["jpeg", "png", "webp", "avif", "heif"]);
export const SIZES = [480, 1200] as const;

/** Validates by decoding (not by extension/MIME), strips EXIF, auto-rotates, writes WebP variants. */
export async function processUpload(file: File) {
  if (file.size > MAX_UPLOAD_BYTES) throw new Error(`${file.name}: file larger than 12 MB`);
  const buf = Buffer.from(await file.arrayBuffer());
  let meta: Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>;
  try {
    meta = await sharp(buf).metadata();
  } catch {
    throw new Error(`${file.name}: not a valid image`);
  }
  if (!meta.format || !ALLOWED.has(meta.format)) throw new Error(`${file.name}: unsupported format`);
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const base = `${Date.now().toString(36)}-${randomBytes(6).toString("hex")}`;
  let width = 0;
  let height = 0;
  for (const size of SIZES) {
    const info = await sharp(buf, { limitInputPixels: 80_000_000 })
      .rotate()
      .resize({ width: size, withoutEnlargement: true })
      .webp({ quality: size === 480 ? 72 : 80 })
      .toFile(path.join(UPLOAD_DIR, `${base}-${size}.webp`));
    if (size === 1200) {
      width = info.width;
      height = info.height;
    }
  }
  return { file: base, width, height };
}

export async function deleteImageFiles(base: string) {
  if (!/^[a-z0-9-]+$/.test(base)) return;
  await Promise.all(SIZES.map((s) => fs.rm(path.join(UPLOAD_DIR, `${base}-${s}.webp`), { force: true })));
}
