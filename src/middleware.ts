import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { isSameOrigin } from "@/lib/security";
import { logSecurityEvent, requestIp } from "@/lib/security-log";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export async function middleware(request: NextRequest, event: NextFetchEvent) {
  // CSRF: toda petición que cambia datos debe venir de este mismo sitio
  if (!SAFE_METHODS.has(request.method)) {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    const extra = process.env.NEXT_PUBLIC_SITE_URL ? [process.env.NEXT_PUBLIC_SITE_URL] : [];
    if (!isSameOrigin(request.headers.get("origin"), host, extra)) {
      event.waitUntil(
        logSecurityEvent({
          event: "csrf_blocked",
          ip: requestIp(request.headers),
          path: request.nextUrl.pathname,
          detail: { origin: (request.headers.get("origin") ?? "").slice(0, 100), method: request.method },
        }),
      );
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }
  }
  return updateSession(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
