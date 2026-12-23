import { IMAGE_WIDTHS, type ImageWidth } from "@/lib/format";

/** Old-style photo links (/media/<base>-<width>.webp) → the same photo on Cloudinary. */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const m = /^([a-z0-9-]+)-(\d+)\.webp$/.exec((await params).path.join("/"));
  const cloud = (process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME)?.trim();
  const width = Number(m?.[2]) as ImageWidth;
  if (!m || !cloud || !IMAGE_WIDTHS.includes(width)) return new Response("Not found", { status: 404 });
  const url = `https://res.cloudinary.com/${encodeURIComponent(cloud)}/image/upload/c_limit,w_${width},h_${Math.round((width * 4) / 3)},q_auto,f_auto/carsbyrajat/${m[1]}`;
  return new Response(null, { status: 308, headers: { Location: url, "Cache-Control": "public, max-age=31536000, immutable" } });
}
