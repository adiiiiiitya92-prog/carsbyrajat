import type { Instrumentation } from "next";

/** Server-side error monitoring: every unhandled request error is stored and shown in Admin → Errors. */
export const onRequestError: Instrumentation.onRequestError = async (err, request) => {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      const { prisma } = await import("./lib/db");
      const e = err as Error & { digest?: string };
      await prisma.errorLog.create({
        data: {
          source: "server",
          message: `${e.message || "Unknown error"}${e.digest ? ` (digest ${e.digest})` : ""}`.slice(0, 500),
          stack: e.stack?.slice(0, 3000),
          path: request.path?.slice(0, 200),
        },
      });
    } catch {}
  }
};
