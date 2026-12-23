/**
 * Cloudflare Worker in front of the website files (dist/).
 * Runs only for /cars/<slug>, /sitemap.xml and /robots.txt (see wrangler.json "run_worker_first");
 * every other file is served straight from Cloudflare's cache and never starts the worker.
 *
 * /cars/<slug>: the page itself is the React app, but WhatsApp/Facebook link previews do not run JavaScript,
 * so the car's title, description and photo are written into the HTML here.
 */
interface Env {
  ASSETS: Fetcher;
  API_URL: string;
}

const escapeAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

type CarMeta = { title: string; description: string; image: string | null; url: string };

async function carMeta(env: Env, slug: string): Promise<CarMeta | null> {
  try {
    const res = await fetch(`${env.API_URL.replace(/\/$/, "")}/api/meta/car/${encodeURIComponent(slug)}`, {
      signal: AbortSignal.timeout(2500),
      cf: { cacheTtl: 300, cacheEverything: true },
    });
    return res.ok ? ((await res.json()) as CarMeta) : null;
  } catch {
    return null; // API slow or down: the page still opens, just without the preview details
  }
}

function withCarMeta(page: Response, meta: CarMeta): Response {
  const title = `${meta.title} | Cars By Rajat`;
  const set = (value: string) => ({ element: (el: Element) => void el.setAttribute("content", value) });
  let rewriter = new HTMLRewriter()
    .on("title", { element: (el) => void el.setInnerContent(title) })
    .on('meta[name="description"]', set(meta.description))
    .on('meta[property="og:title"]', set(title))
    .on('meta[property="og:description"]', set(meta.description))
    .on("head", {
      element: (el) =>
        void el.append(`<meta property="og:url" content="${escapeAttr(meta.url)}" /><link rel="canonical" href="${escapeAttr(meta.url)}" />`, { html: true }),
    });
  if (meta.image) rewriter = rewriter.on('meta[property="og:image"]', set(meta.image));
  const res = rewriter.transform(page);
  const headers = new Headers(res.headers);
  headers.set("Cache-Control", "public, max-age=0, must-revalidate");
  return new Response(res.body, { status: res.status, headers });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/robots.txt") {
      return new Response(`User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${url.origin}/sitemap.xml\n`, {
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
      });
    }

    if (url.pathname === "/sitemap.xml") {
      try {
        const res = await fetch(`${env.API_URL.replace(/\/$/, "")}/sitemap.xml`, { signal: AbortSignal.timeout(5000), cf: { cacheTtl: 900, cacheEverything: true } });
        if (res.ok) return new Response(res.body, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=900" } });
      } catch {}
      return new Response("Sitemap is not available right now.", { status: 503 });
    }

    const car = /^\/cars\/([^/]+)\/?$/.exec(url.pathname);
    if (car && request.method === "GET") {
      const [page, meta] = await Promise.all([env.ASSETS.fetch(new Request(new URL("/", url), request)), carMeta(env, decodeURIComponent(car[1]))]);
      return meta && page.ok ? withCarMeta(page, meta) : page;
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
