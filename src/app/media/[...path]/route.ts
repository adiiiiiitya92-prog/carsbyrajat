import { cloudinaryUrl } from "@/lib/images";
import type { ImageWidth } from "@/lib/format";

export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const m = /^([a-z0-9-]+)-(480|800|1200|1600)\.webp$/.exec((await params).path.join("/"));
  const url = m && cloudinaryUrl(m[1], Number(m[2]) as ImageWidth);
  if (!url) return new Response("Not found", { status: 404 });
  return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "public, max-age=31536000, immutable" } });
}
