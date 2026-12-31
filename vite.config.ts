import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/** Cloudflare reads public headers from dist/_headers. The API address goes into the CSP, so it is written at build time. */
function securityHeaders(apiUrl: string, siteUrl: string): Plugin {
  const api = apiUrl ? new URL(apiUrl).origin : "";
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://static.cloudflareinsights.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' data: blob: https://res.cloudinary.com https://www.google-analytics.com https://www.googletagmanager.com",
    "font-src 'self' https://fonts.gstatic.com",
    `connect-src 'self' ${api} https://api.cloudinary.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://cloudflareinsights.com https://*.cloudflareinsights.com`.replace(/ +/g, " "),
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    siteUrl.startsWith("https://") ? "upgrade-insecure-requests" : "",
  ]
    .filter(Boolean)
    .join("; ");
  const lines = [
    "/*",
    `  Content-Security-Policy: ${csp}`,
    ...(siteUrl.startsWith("https://") ? ["  Strict-Transport-Security: max-age=63072000; includeSubDomains"] : []),
    "  X-Content-Type-Options: nosniff",
    "  X-Frame-Options: DENY",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "  Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()",
    "  Cross-Origin-Opener-Policy: same-origin",
    "",
    "/assets/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
    "/images/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
  ];
  return {
    name: "cbr-security-headers",
    apply: "build",
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "_headers", source: lines.join("\n") });
    },
  };
}

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  if (command === "build" && mode === "production" && !env.VITE_API_URL) {
    throw new Error("Set VITE_API_URL (e.g. https://api.carsbyrajat.com) before building the website.");
  }
  return {
    plugins: [react(), tailwindcss(), securityHeaders(env.VITE_API_URL || "", env.VITE_SITE_URL || "")],
    resolve: {
      alias: {
        "@server": here("./server"),
        "@": here("./src"),
        // The pages were written for Next.js; these small files give the same imports on React Router.
        "next/link": here("./src/shims/next-link.tsx"),
        "next/navigation": here("./src/shims/next-navigation.ts"),
        "next/image": here("./src/shims/next-image.tsx"),
        "next/script": here("./src/shims/next-script.tsx"),
      },
    },
    server: {
      port: 5173,
      // In development the API runs on :3010; the website calls it through Vite on the same address.
      proxy: { "/api": "http://localhost:3010", "/sitemap.xml": "http://localhost:3010" },
    },
    build: { outDir: "dist", sourcemap: false, chunkSizeWarningLimit: 900 },
  };
});
