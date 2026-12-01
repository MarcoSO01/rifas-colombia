import { NextResponse } from "next/server";
import { createHash, randomUUID } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp, publicErrorCode } from "@/lib/api-errors";
import { sniffFileType, validateOrderInput, type ReceiptType } from "@/lib/security";
import { logSecurityEvent } from "@/lib/security-log";
import { recordConsents } from "@/lib/privacy";
import { orderTotal } from "@/lib/pricing";
import { purchaseBuyerMessage, purchaseOwnerMessage, type RaffleInfo } from "@/lib/messages";
import { queueWhatsApp, sendTemplate, whatsappMode } from "@/lib/whatsapp";
import { mergeSettings } from "@/lib/settings";
import type { SiteSettings, Transaction } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

// Vercel limita el cuerpo de la petición a ~4.5 MB
const MAX_FILE = 4 * 1024 * 1024;
const EXT: Record<ReceiptType, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf",
};

const fail = (code: string, status = 400) => NextResponse.json({ error: code }, { status });

export async function POST(req: Request) {
  const admin = createAdminClient();
  if (!admin) return fail("SERVER_NOT_CONFIGURED", 500);
  const ip = clientIp(req);
  const logFail = (event: "validation_failed" | "invalid_file" | "rate_limited", code: string) =>
    logSecurityEvent({ event, ip, path: "/api/orders", detail: { code } });

  if (!(req.headers.get("content-type") ?? "").includes("multipart/form-data")) return fail("INVALID_REQUEST");
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("INVALID_REQUEST");
  }

  // 1. Validación con esquema en el servidor (la del navegador no cuenta)
  const parsed = validateOrderInput({
    raffleId: form.get("raffleId"),
    method: form.get("method"),
    plan: form.get("plan"),
    amountDeclared: form.get("amountDeclared"),
    name: form.get("name"),
    nationalId: form.get("nationalId"),
    phone: form.get("phone"),
    numbers: form.get("numbers"),
  });
  if (!parsed.ok) {
    await logFail("validation_failed", parsed.code);
    return fail(parsed.code);
  }
  const { raffleId, method, plan, amountDeclared, name, nationalId, phone, numbers } = parsed.value;
  // Consentimientos separados por finalidad (ninguno viene marcado por defecto en el formulario)
  if (form.get("adult") !== "true") return fail("ADULT_REQUIRED");
  if (form.get("consentTerms") !== "true" || form.get("consentPrivacy") !== "true") return fail("CONSENT_REQUIRED");
  const rememberDevice = form.get("rememberDevice") === "true";

  // 2. Anti-abuso: máx. 8 intentos de compra cada 10 min por IP
  const ipKey = "order:" + createHash("sha256").update(ip + (process.env.RATE_LIMIT_SALT ?? "rifas")).digest("hex").slice(0, 32);
  const { data: allowed } = await admin.rpc("hit_rate_limit", { p_key: ipKey, p_max: 8, p_window_minutes: 10 });
  if (allowed === false) {
    await logFail("rate_limited", "RATE_LIMITED");
    return fail("RATE_LIMITED", 429);
  }

  // 3. Comprobante (privado): el tipo se decide por el CONTENIDO del archivo,
  //    no por la extensión ni por lo que diga el navegador; el nombre se genera aquí.
  let receiptPath: string | null = null;
  let receiptBytes: Uint8Array | null = null;
  let receiptType: ReceiptType | null = null;
  if (method !== "cash") {
    const file = form.get("receipt");
    if (!(file instanceof File) || file.size === 0) return fail("RECEIPT_REQUIRED");
    if (file.size > MAX_FILE) return fail("FILE_TOO_LARGE");
    receiptBytes = new Uint8Array(await file.arrayBuffer());
    receiptType = sniffFileType(receiptBytes);
    if (!receiptType) {
      await logFail("invalid_file", "INVALID_FILE");
      return fail("INVALID_FILE");
    }
    receiptPath = `guest/${raffleId}/${Date.now()}-${randomUUID()}.${EXT[receiptType]}`;
  }

  // 4. Solo se sube el archivo si la rifa existe y está a la venta
  const { data: saleRaffle } = await admin.from("raffles").select("id, status").eq("id", raffleId).maybeSingle();
  if (!saleRaffle || saleRaffle.status !== "published") return fail("RAFFLE_NOT_AVAILABLE");

  if (receiptPath && receiptBytes && receiptType) {
    const { error: upErr } = await admin.storage
      .from("receipts")
      .upload(receiptPath, receiptBytes, { contentType: receiptType, upsert: false });
    if (upErr) return fail("INVALID_FILE");
  }

  const { data: tx, error } = await admin
    .rpc("create_guest_order", {
      p_raffle_id: raffleId,
      p_numbers: numbers,
      p_method: method,
      p_plan: plan,
      p_amount_declared: plan === "partial" ? amountDeclared : null, // el TOTAL lo calcula la BD
      p_receipt_path: receiptPath,
      p_buyer_name: name,
      p_buyer_national_id: nationalId,
      p_buyer_phone: phone,
    })
    .single<Transaction>();

  if (error || !tx) {
    if (receiptPath) await admin.storage.from("receipts").remove([receiptPath]);
    return fail(publicErrorCode(error?.message), 400);
  }

  // ----- Registro de consentimientos (versión del texto aceptado) -----
  await recordConsents(admin, { nationalId, phone, transactionId: tx.id }, [
    { purpose: "adult", granted: true },
    { purpose: "terms", granted: true },
    { purpose: "privacy", granted: true },
    { purpose: "remember_device", granted: rememberDevice },
  ]);

  // ----- Lo mostrado = lo cobrado: la BD debe haber cobrado precio × cantidad -----
  const { data: priced } = await admin.from("raffles").select("ticket_price").eq("id", tx.raffle_id).single<{ ticket_price: number }>();
  if (priced && Number(tx.amount_total) !== orderTotal(Number(priced.ticket_price), tx.numbers.length)) {
    console.error(`[orders] total inesperado en ${tx.code}: cobrado ${tx.amount_total}, esperado ${orderTotal(Number(priced.ticket_price), tx.numbers.length)}`);
  }

  // ----- Mensajes de WhatsApp (nunca bloquean la compra) -----
  const [{ data: raffle }, { data: settingsRow }] = await Promise.all([
    admin.from("raffles").select("title, total_numbers, draw_date, lottery_reference").eq("id", tx.raffle_id).single<RaffleInfo>(),
    admin.from("site_settings").select("*").eq("id", 1).maybeSingle<SiteSettings>(),
  ]);
  const settings = mergeSettings(settingsRow);
  const ownerPhone = settings.owner_whatsapp;
  const buyerMsg = raffle ? purchaseBuyerMessage(tx, raffle) : null;
  const ownerMsg = raffle ? purchaseOwnerMessage(tx, raffle) : null;

  let buyerSent = false;
  let ownerSent = false;
  const mode = whatsappMode();
  if (mode === "bot" && buyerMsg && ownerMsg) {
    // El bot de WhatsApp (en tu PC) los envía en segundos
    const q = await queueWhatsApp(admin, [
      { kind: "purchase_buyer", phone: tx.buyer_phone!, body: buyerMsg.text, raffle_id: tx.raffle_id, transaction_id: tx.id },
      ...(ownerPhone ? [{ kind: "purchase_owner" as const, phone: ownerPhone, body: ownerMsg.text, raffle_id: tx.raffle_id, transaction_id: tx.id }] : []),
    ]);
    buyerSent = q.ok;
    ownerSent = q.ok && Boolean(ownerPhone);
  } else if (mode === "api" && buyerMsg && ownerMsg) {
    const [b, o] = await Promise.all([
      sendTemplate(tx.buyer_phone!, "purchase_buyer", buyerMsg.params),
      ownerPhone ? sendTemplate(ownerPhone, "purchase_owner", ownerMsg.params) : Promise.resolve(null),
    ]);
    buyerSent = b.ok;
    ownerSent = Boolean(o?.ok);
    const logs = [
      { raffle_id: tx.raffle_id, transaction_id: tx.id, kind: "purchase_buyer", phone: tx.buyer_phone, status: b.ok ? "sent" : "failed", provider_id: b.id ?? null, error: b.error ?? null },
      ...(o ? [{ raffle_id: tx.raffle_id, transaction_id: tx.id, kind: "purchase_owner", phone: ownerPhone, status: o.ok ? "sent" : "failed", provider_id: o.id ?? null, error: o.error ?? null }] : []),
    ];
    await admin.from("notifications").insert(logs);
  }

  return NextResponse.json({
    tx: {
      id: tx.id, code: tx.code, created_at: tx.created_at, raffle_id: tx.raffle_id, numbers: tx.numbers, method: tx.method, plan: tx.plan,
      amount_total: tx.amount_total, amount_declared: tx.amount_declared, amount_paid: tx.amount_paid,
      status: tx.status, expires_at: tx.expires_at, buyer_name: tx.buyer_name,
    },
    whatsapp: {
      mode,
      buyerSent,
      ownerSent,
      buyerText: buyerMsg?.text ?? null,
      ownerText: ownerMsg?.text ?? null,
      ownerPhone,
    },
  });
}
