import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp } from "@/lib/api-errors";
import { normalizeNationalId, normalizePhone } from "@/lib/security";
import { logSecurityEvent } from "@/lib/security-log";
import { recordConsents, subjectHash } from "@/lib/privacy";
import { queueWhatsApp, whatsappMode } from "@/lib/whatsapp";
import { mergeSettings } from "@/lib/settings";
import { EMPRESA } from "@/config/legal";
import type { SiteSettings } from "@/lib/types";

export const runtime = "nodejs";

/**
 * Centro de privacidad del titular (Ley 1581 de 2012).
 * POST { action, nationalId, phone, kind?, message? }
 *  - export:   descarga TODOS sus datos (JSON)
 *  - optout:   dejar de recibir recordatorios por WhatsApp   · optin: volver a recibirlos
 *  - request:  consulta, corrección, eliminación, revocatoria o reclamo (lo atiende el admin)
 * La identidad se comprueba con cédula + celular de una compra existente.
 */
const KINDS = ["query", "correct", "delete", "revoke", "complaint"] as const;
const KIND_LABEL: Record<(typeof KINDS)[number], string> = {
  query: "Consulta", correct: "Corrección", delete: "Eliminación", revoke: "Revocatoria de autorización", complaint: "Reclamo",
};
const hash = (v: string) => createHash("sha256").update(v + (process.env.RATE_LIMIT_SALT ?? "rifas")).digest("hex").slice(0, 32);
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  const admin = createAdminClient();
  if (!admin) return json({ error: "SERVER_NOT_CONFIGURED" }, 500);
  const ip = clientIp(req);
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) return json({ error: "INVALID_REQUEST" }, 400);

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action ?? "");
  const id = normalizeNationalId(body.nationalId);
  const phone = normalizePhone(body.phone);
  if (!["export", "optout", "optin", "request"].includes(action) || !/^[0-9A-Z]{5,15}$/.test(id) || !/^3\d{9}$/.test(phone)) {
    await logSecurityEvent({ event: "validation_failed", ip, path: "/api/privacy", detail: { action: action.slice(0, 20) } });
    return json({ error: "INVALID_REQUEST" }, 400);
  }

  // Mismos límites que la consulta de boletas (por IP y por cédula)
  const [{ data: ipOk }, { data: idOk }] = await Promise.all([
    admin.rpc("hit_rate_limit", { p_key: "privacy:" + hash(ip), p_max: 10, p_window_minutes: 10 }),
    admin.rpc("hit_rate_limit", { p_key: "lookup-id:" + hash(id), p_max: 10, p_window_minutes: 60 }),
  ]);
  if (ipOk === false || idOk === false) {
    await logSecurityEvent({ event: "rate_limited", ip, path: "/api/privacy" });
    return json({ error: "RATE_LIMITED" }, 429);
  }

  const { data: txs } = await admin
    .from("transactions")
    .select("id, code, created_at, numbers, method, plan, amount_total, amount_declared, amount_paid, status, expires_at, buyer_name, buyer_national_id, buyer_phone, receipt_path, raffles(title, draw_date, status)")
    .eq("buyer_national_id", id)
    .eq("buyer_phone", phone)
    .order("created_at", { ascending: false })
    .limit(200);
  const hasData = Boolean(txs?.length);

  // ---------- Solicitud (se acepta aunque no haya compras: puede ser un reclamo) ----------
  if (action === "request") {
    const kind = String(body.kind ?? "") as (typeof KINDS)[number];
    const message = String(body.message ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, 1000);
    if (!KINDS.includes(kind)) return json({ error: "INVALID_REQUEST" }, 400);
    const { data: reqRow, error } = await admin
      .from("data_requests")
      .insert({ kind, national_id: id, phone, message: message || null })
      .select("id, created_at")
      .single();
    if (error || !reqRow) return json({ error: "PRIVACY_NOT_CONFIGURED" }, 503);
    if (kind === "revoke") {
      await recordConsents(admin, { nationalId: id, phone, source: "privacy_center" }, [{ purpose: "privacy", granted: false }]);
    }
    // Aviso al responsable para que responda a tiempo (consultas 10 días hábiles, reclamos 15)
    const { data: settingsRow } = await admin.from("site_settings").select("*").eq("id", 1).maybeSingle<SiteSettings>();
    const owner = mergeSettings(settingsRow).owner_whatsapp;
    if (owner && whatsappMode() === "bot") {
      await queueWhatsApp(admin, [{
        kind: "manual",
        phone: owner,
        body: `🛡️ Solicitud de datos personales #${reqRow.id} (${KIND_LABEL[kind]})\nTitular: C.C. ${id} · Cel. ${phone}\n${message ? `Mensaje: ${message}\n` : ""}Respóndela desde Admin → Privacidad. Plazo legal: ${kind === "query" ? "10" : "15"} días hábiles.`,
      }]);
    }
    return json({ ok: true, requestId: reqRow.id, hasData });
  }

  if (!hasData) return json({ error: "NO_DATA" }, 404);

  // ---------- Bajas / altas de recordatorios ----------
  if (action === "optout" || action === "optin") {
    const { error } =
      action === "optout"
        ? await admin.from("whatsapp_optouts").upsert({ phone, source: "privacy_center" })
        : await admin.from("whatsapp_optouts").delete().eq("phone", phone);
    if (error) return json({ error: "PRIVACY_NOT_CONFIGURED" }, 503);
    await recordConsents(admin, { nationalId: id, phone, source: "privacy_center" }, [{ purpose: "whatsapp_reminders", granted: action === "optin" }]);
    return json({ ok: true, optedOut: action === "optout" });
  }

  // ---------- Exportar todos los datos ----------
  const subject = subjectHash(id, phone);
  const [{ data: consents }, { data: optout }, { data: requests }] = await Promise.all([
    admin.from("consent_records").select("created_at, purpose, granted, doc_version, source").eq("subject_hash", subject).order("created_at"),
    admin.from("whatsapp_optouts").select("created_at").eq("phone", phone).maybeSingle(),
    admin.from("data_requests").select("id, created_at, kind, status, resolved_at").eq("national_id", id).eq("phone", phone).order("created_at"),
  ]);
  return json({
    responsable: { nombre: EMPRESA.nombreComercial, razonSocial: EMPRESA.razonSocial, nit: EMPRESA.nit, correo: EMPRESA.correo },
    generado: new Date().toISOString(),
    titular: { cedula: id, celular: phone, nombre: txs![0].buyer_name },
    compras: txs!.map(({ receipt_path, ...t }) => ({ ...t, comprobante_adjunto: Boolean(receipt_path) })),
    consentimientos: consents ?? [],
    recordatoriosWhatsApp: optout ? `Desactivados desde ${optout.created_at}` : "Activos",
    solicitudes: requests ?? [],
  });
}
