// Generates optimized images, favicon and OG image from the source brand assets.
import sharp from "sharp";
import fs from "node:fs/promises";

const out = "public/images";
await fs.mkdir(out, { recursive: true });

// Hero: responsive WebP + AVIF
for (const w of [768, 1280, 1532]) {
  await sharp("assets/hero-source.webp").resize({ width: w }).webp({ quality: 78 }).toFile(`${out}/hero-${w}.webp`);
}

// Logo: remove white background -> transparent PNG, trimmed
const { data, info } = await sharp("assets/logo-source.png").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (let i = 0; i < data.length; i += 4) {
  const r = data[i], g = data[i + 1], b = data[i + 2];
  const min = Math.min(r, g, b);
  // whiteness: pixels close to white become transparent, soft edge for anti-aliasing
  if (min > 235) data[i + 3] = 0;
  else if (min > 200) data[i + 3] = Math.round(((235 - min) / 35) * 255);
}
const logo = sharp(data, { raw: info }).trim({ threshold: 5 });
const logoBuf = await logo.png().toBuffer();
await sharp(logoBuf).resize({ width: 600 }).webp({ quality: 90 }).toFile(`${out}/logo.webp`);
await sharp(logoBuf).resize({ width: 600 }).png({ compressionLevel: 9 }).toFile(`${out}/logo.png`);

// Emblem only (crown + wings + shield) – top portion of logo for compact header/favicons
const meta = await sharp(logoBuf).metadata();
const emblemBuf = await sharp(logoBuf).extract({ left: 0, top: 0, width: meta.width, height: Math.round(meta.height * 0.6) }).trim({ threshold: 5 }).png().toBuffer();
await sharp(emblemBuf).resize({ height: 160 }).webp({ quality: 90 }).toFile(`${out}/emblem.webp`);

// Favicons (app router file conventions)
const square = (size, bg) => sharp(emblemBuf).resize(Math.round(size * 0.86), Math.round(size * 0.86), { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).extend({ top: Math.round(size * 0.07), bottom: size - Math.round(size * 0.86) - Math.round(size * 0.07), left: Math.round(size * 0.07), right: size - Math.round(size * 0.86) - Math.round(size * 0.07), background: { r: 0, g: 0, b: 0, alpha: 0 } }).flatten({ background: bg }).png();
await square(512, { r: 11, g: 13, b: 18, alpha: 1 }).toFile("src/app/icon.png");
await square(180, { r: 11, g: 13, b: 18, alpha: 1 }).toFile("src/app/apple-icon.png");
await square(192, { r: 11, g: 13, b: 18, alpha: 1 }).toFile("public/icon-192.png");
await square(512, { r: 11, g: 13, b: 18, alpha: 1 }).toFile("public/icon-512.png");

// Open Graph image 1200x630
await sharp("assets/hero-source.webp").resize(1200, 630, { fit: "cover", position: "centre" }).jpeg({ quality: 80, mozjpeg: true }).toFile("src/app/opengraph-image.jpg");
await fs.copyFile("src/app/opengraph-image.jpg", "src/app/twitter-image.jpg");
console.log("assets ready", meta.width, meta.height);
