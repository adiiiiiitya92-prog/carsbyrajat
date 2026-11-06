import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const SESSION_COOKIE = "cbr_session";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // 1) Force HTTPS when the public site URL is https (behind Nginx/Cloudflare which set x-forwarded-proto)
  const host = req.headers.get("host") || "";
  if (
    process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://") &&
    req.headers.get("x-forwarded-proto") === "http" &&
    !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)
  ) {
    const url = req.nextUrl.clone();
    url.protocol = "https:";
    return NextResponse.redirect(url, 308);
  }

  // 2) Fast edge guard for admin pages (full DB check happens again on the server)
  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    let ok = false;
    if (token && process.env.AUTH_SECRET) {
      try {
        await jwtVerify(token, new TextEncoder().encode(process.env.AUTH_SECRET), { algorithms: ["HS256"] });
        ok = true;
      } catch {}
    }
    if (!ok) {
      const url = req.nextUrl.clone();
      url.pathname = "/admin/login";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  const res = NextResponse.next();
  if (pathname.startsWith("/admin")) {
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    res.headers.set("Cache-Control", "no-store");
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|images/|media/|favicon.ico|icon.png|apple-icon.png).*)"],
};
