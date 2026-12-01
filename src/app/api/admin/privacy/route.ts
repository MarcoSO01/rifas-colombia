import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizeNationalId, normalizePhone } from "@/lib/security";
import { RETENCION } from "@/config/legal";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Acciones de privacidad del administrador:
 *  - anonymize       { nationalId, phone, requestId? } → anonimiza compras cerradas y borra sus comprobantes
 *  - resolve         { requestId, status: "done" | "rejected", note? }
 *  - purge_receipts  {} → borra comprobantes de rifas finalizadas hace más de N días
 */
export async function POST(req: Request) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const service = createAdminClient();
  if (!service) return NextResponse.json({ error: "SERVER_NOT_CONFIGURED" }, { status: 500 });
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const requestId = Number(body.requestId) || null;

  if (body.action === "anonymize") {
    const id = normalizeNationalId(body.nationalId);
    const phone = normalizePhone(body.phone);
    if (!id || !phone) return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
    // La función SQL vuelve a comprobar que quien llama es admin
    const { data, error } = await guard.supabase.rpc("admin_anonymize_buyer", { p_national_id: id, p_phone: phone });
    if (error) return NextResponse.json({ error: "Falta ejecutar la migración 007 o los datos no son válidos." }, { status: 400 });
    const result = data as { anonymized: number; active_kept: number; receipt_paths: string[] };
    if (result.receipt_paths?.length) await service.storage.from("receipts").remove(result.receipt_paths);
    if (requestId && result.active_kept === 0) {
      await guard.supabase.from("data_requests")
        .update({ status: "done", resolved_at: new Date().toISOString(), admin_note: `Anonimizadas ${result.anonymized} compras` })
        .eq("id", requestId);
    }
    return NextResponse.json({ ok: true, anonymized: result.anonymized, activeKept: result.active_kept, receiptsDeleted: result.receipt_paths?.length ?? 0 });
  }

  if (body.action === "resolve") {
    const status = body.status === "rejected" ? "rejected" : "done";
    if (!requestId) return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
    const { error } = await guard.supabase.from("data_requests")
      .update({ status, resolved_at: new Date().toISOString(), admin_note: String(body.note ?? "").slice(0, 500) || null })
      .eq("id", requestId);
    if (error) return NextResponse.json({ error: "No se pudo actualizar" }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "purge_receipts") {
    const cutoff = new Date(Date.now() - RETENCION.comprobantesDiasTrasSorteo * 86400_000).toISOString();
    const { data: rows } = await service
      .from("transactions")
      .select("id, receipt_path, raffles!inner(status, draw_date)")
      .not("receipt_path", "is", null)
      .eq("raffles.status", "finished")
      .lt("raffles.draw_date", cutoff)
      .limit(500);
    const list = (rows ?? []) as { id: string; receipt_path: string }[];
    if (list.length) {
      await service.storage.from("receipts").remove(list.map((r) => r.receipt_path));
      await service.from("transactions").update({ receipt_path: null }).in("id", list.map((r) => r.id));
    }
    return NextResponse.json({ ok: true, deleted: list.length });
  }

  return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
}
