import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { logSecurityEvent, requestIp } from "@/lib/security-log";

/**
 * Verifica EN EL SERVIDOR, en cada petición, que quien llama es administrador.
 * Si no lo es, registra el intento y devuelve la respuesta de error lista.
 */
export async function requireAdmin(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  let allowed = false;
  if (user) {
    const { data: me } = await supabase.from("users").select("role").eq("id", user.id).single();
    allowed = me?.role === "admin";
  }
  if (!allowed) {
    await logSecurityEvent({
      event: "admin_denied",
      ip: requestIp(req.headers),
      userId: user?.id ?? null,
      path: new URL(req.url).pathname,
      detail: { authenticated: Boolean(user) },
    });
    return { ok: false as const, response: NextResponse.json({ error: "FORBIDDEN" }, { status: user ? 403 : 401 }) };
  }
  return { ok: true as const, supabase, user: user! };
}
