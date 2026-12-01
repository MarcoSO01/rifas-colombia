import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp } from "@/lib/api-errors";
import { normalizeNationalId, normalizePhone } from "@/lib/security";
import { logSecurityEvent } from "@/lib/security-log";

export const runtime = "nodejs";

const hash = (v: string) => createHash("sha256").update(v + (process.env.RATE_LIMIT_SALT ?? "rifas")).digest("hex").slice(0, 32);

/** Consulta de boletas por cédula + celular (ambos deben coincidir) */
export async function POST(req: Request) {
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "SERVER_NOT_CONFIGURED" }, { status: 500 });
  const ip = clientIp(req);

  if (!(req.headers.get("content-type") ?? "").includes("application/json")) {
    return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
  }
  const body = (await req.json().catch(() => ({}))) as { nationalId?: unknown; phone?: unknown };
  const id = normalizeNationalId(body.nationalId);
  const phone = normalizePhone(body.phone);
  if (!/^[0-9A-Z]{5,15}$/.test(id) || !/^3\d{9}$/.test(phone)) {
    await logSecurityEvent({ event: "validation_failed", ip, path: "/api/lookup", detail: { code: "INVALID_REQUEST" } });
    return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
  }

  // Límite por IP (15 cada 10 min) y por cédula (10 cada hora, aunque cambien de IP):
  // evita que alguien adivine celulares probando muchas combinaciones.
  const [{ data: ipOk }, { data: idOk }] = await Promise.all([
    admin.rpc("hit_rate_limit", { p_key: "lookup:" + hash(ip), p_max: 15, p_window_minutes: 10 }),
    admin.rpc("hit_rate_limit", { p_key: "lookup-id:" + hash(id), p_max: 10, p_window_minutes: 60 }),
  ]);
  if (ipOk === false || idOk === false) {
    await logSecurityEvent({ event: "rate_limited", ip, path: "/api/lookup", detail: { by: ipOk === false ? "ip" : "cedula" } });
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }

  const { data } = await admin
    .from("transactions")
    .select(
      "id, code, numbers, method, plan, amount_total, amount_declared, amount_paid, status, expires_at, admin_note, created_at, buyer_name, raffles(title, slug, total_numbers, draw_date, status, winner_number)",
    )
    .eq("buyer_national_id", id)
    .eq("buyer_phone", phone)
    .order("created_at", { ascending: false })
    .limit(50);

  return NextResponse.json({ orders: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
}
