import { createHash } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { LEGAL_DOCS } from "@/config/legal";

/**
 * Identificador seudónimo del titular para el registro de consentimientos:
 * así no se guarda la cédula ni el celular en claro en esa tabla.
 */
export function subjectHash(nationalId: string, phone: string) {
  return createHash("sha256")
    .update(`${nationalId}|${phone}|${process.env.RATE_LIMIT_SALT ?? "rifas"}`)
    .digest("hex");
}

type ConsentPurpose = "terms" | "privacy" | "adult" | "remember_device" | "whatsapp_reminders";

/** Guarda los consentimientos. Si la migración 007 no está aplicada, no rompe la compra. */
export async function recordConsents(
  admin: SupabaseClient,
  input: { nationalId: string; phone: string; transactionId?: string | null; source?: "checkout" | "privacy_center" | "admin" },
  items: { purpose: ConsentPurpose; granted: boolean }[],
) {
  const subject = subjectHash(input.nationalId, input.phone);
  const version = (p: ConsentPurpose) =>
    p === "terms" ? LEGAL_DOCS.terminos.version : p === "privacy" || p === "whatsapp_reminders" ? LEGAL_DOCS.privacidad.version : "1.0";
  const { error } = await admin.from("consent_records").insert(
    items.map((i) => ({
      subject_hash: subject,
      transaction_id: input.transactionId ?? null,
      purpose: i.purpose,
      granted: i.granted,
      doc_version: version(i.purpose),
      source: input.source ?? "checkout",
    })),
  );
  if (error) console.warn("[privacidad] no se registraron los consentimientos (¿falta la migración 007?)");
  return !error;
}

/** Celulares que pidieron no recibir recordatorios. Si la tabla no existe, devuelve vacío. */
export async function optedOutPhones(admin: SupabaseClient, phones: string[]): Promise<Set<string>> {
  if (!phones.length) return new Set();
  const { data, error } = await admin.from("whatsapp_optouts").select("phone").in("phone", phones);
  if (error) return new Set();
  return new Set((data ?? []).map((r) => String(r.phone)));
}
