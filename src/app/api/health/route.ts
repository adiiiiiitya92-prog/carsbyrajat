import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Website + database check for uptime monitors. In production the database sits behind the VPS API. */
export async function GET() {
  try {
    if (process.env.API_URL) {
      const res = await fetch(`${process.env.API_URL.replace(/\/$/, "")}/health`, { cache: "no-store" });
      if (!res.ok) throw new Error(`API ${res.status}`);
    } else {
      await (await db()).$queryRaw`SELECT 1`;
    }
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
