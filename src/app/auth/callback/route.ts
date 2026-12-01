import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/security";
import { logSecurityEvent, requestIp } from "@/lib/security-log";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"), "/");

  const forwardedHost = request.headers.get("x-forwarded-host");
  const base = process.env.NODE_ENV === "development" || !forwardedHost ? origin : `https://${forwardedHost}`;

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      await logSecurityEvent({ event: "login_ok", ip: requestIp(request.headers), userId: data.user?.id ?? null, path: "/auth/callback" });
      return NextResponse.redirect(`${base}${next}`);
    }
  }
  await logSecurityEvent({
    event: "login_failed",
    ip: requestIp(request.headers),
    path: "/auth/callback",
    detail: { reason: code ? "exchange_failed" : (searchParams.get("error") ?? "no_code").slice(0, 60) },
  });
  return NextResponse.redirect(`${base}/login?error=auth`);
}
