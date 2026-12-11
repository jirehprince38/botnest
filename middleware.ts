import { NextResponse, type NextRequest } from "next/server";

const PROTECTED = ["/dashboard", "/bots", "/console", "/files", "/backups", "/settings", "/billing", "/admin"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // CSRF defence: state-changing browser API calls must come from our own origin.
  // Node agents (/api/agent/*) authenticate with a bearer secret instead and send no Origin.
  if (pathname.startsWith("/api/") && !pathname.startsWith("/api/agent/") && !["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    let ok = false;
    try {
      const origin = req.headers.get("origin");
      ok = !!origin && new URL(origin).host === req.headers.get("host");
    } catch {}
    if (!ok) return NextResponse.json({ error: "Cross-origin request blocked" }, { status: 403 });
  }

  if (PROTECTED.some((p) => pathname === p || pathname.startsWith(p + "/")) && !req.cookies.get("botnest_session")) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
