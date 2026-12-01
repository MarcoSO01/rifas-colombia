/**
 * Registro de actividad sospechosa en la tabla public.security_events
 * (migración 006). Usa fetch directo a la API de Supabase, así funciona
 * igual en el middleware (Edge) y en las rutas (Node).
 *
 * NUNCA registrar contraseñas, tokens, claves ni el contenido de archivos.
 * Si la tabla no existe o algo falla, se ignora: el registro jamás debe
 * tumbar una petición.
 */

export type SecurityEvent =
  | "csrf_blocked"           // POST desde otro sitio
  | "admin_denied"           // intento de entrar al panel o a la API de admin sin ser admin
  | "rate_limited"           // superó el límite de peticiones
  | "validation_failed"      // datos inválidos en compra / consulta
  | "invalid_file"           // comprobante con tipo/contenido no permitido
  | "login_failed"           // error al volver de Google
  | "login_ok";              // inicio de sesión correcto (para auditar accesos al admin)

export interface SecurityEventInput {
  event: SecurityEvent;
  ip?: string | null;
  userId?: string | null;
  path?: string | null;
  detail?: Record<string, string | number | boolean | null>;
}

export function requestIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown";
}

export async function logSecurityEvent(e: SecurityEventInput): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return;
  try {
    await fetch(`${url}/rest/v1/security_events`, {
      method: "POST",
      headers: {
        apikey: key,
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
        prefer: "return=minimal",
      },
      body: JSON.stringify({
        event: e.event,
        ip: (e.ip ?? "").slice(0, 64) || null,
        user_id: e.userId ?? null,
        path: (e.path ?? "").slice(0, 200) || null,
        detail: e.detail ?? {},
      }),
      signal: AbortSignal.timeout(2500),
    });
  } catch {
    // silencioso a propósito
  }
}
