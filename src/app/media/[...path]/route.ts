import fs from "node:fs/promises";
import path from "node:path";
import { UPLOAD_DIR } from "@/lib/images";

export const runtime = "nodejs";

/** Serves processed car photos from UPLOAD_DIR (outside the build). Strict filename whitelist → no path traversal. */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await params;
  const name = parts.join("/");
  if (parts.length !== 1 || !/^[a-z0-9-]+-(480|1200)\.webp$/.test(name)) {
    return new Response("Not found", { status: 404 });
  }
  try {
    const buf = await fs.readFile(path.join(UPLOAD_DIR, name));
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
