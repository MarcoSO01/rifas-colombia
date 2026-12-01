/**
 * Utilidades de seguridad SIN dependencias (se usan en el servidor, en el
 * middleware y en las pruebas automáticas de tests/).
 */

// ---------------------------------------------------------------------------
// Redirecciones: solo rutas internas ("/algo"), nunca otro dominio
// ---------------------------------------------------------------------------
export function safeNextPath(next: string | null | undefined, fallback = "/"): string {
  if (!next || typeof next !== "string") return fallback;
  // "//evil.com" y "/\evil.com" son URLs absolutas para el navegador
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(next)) return fallback;
  return next.slice(0, 512);
}

// ---------------------------------------------------------------------------
// CSRF: una petición que cambia datos debe venir de nuestro propio sitio
// ---------------------------------------------------------------------------
/**
 * true si la petición es del mismo sitio. Los navegadores SIEMPRE envían
 * "Origin" en un POST entre sitios, así que si falta (curl, servidores) no
 * hay cookies de una víctima en juego y se permite.
 */
export function isSameOrigin(originHeader: string | null, host: string | null, extraAllowed: string[] = []): boolean {
  if (!originHeader) return true;
  if (originHeader === "null") return false;
  let originHost: string;
  try {
    originHost = new URL(originHeader).host.toLowerCase();
  } catch {
    return false;
  }
  const allowed = new Set(
    [host, ...extraAllowed.map((u) => { try { return new URL(u).host; } catch { return u; } })]
      .filter(Boolean)
      .map((h) => String(h).toLowerCase()),
  );
  return allowed.has(originHost);
}

// ---------------------------------------------------------------------------
// Enlaces: solo http(s). Bloquea javascript:, data:, vbscript:, etc.
// ---------------------------------------------------------------------------
export function isSafeHttpUrl(raw: string | null | undefined, { httpsOnly = false } = {}): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw.trim());
    return httpsOnly ? u.protocol === "https:" : u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

/** Devuelve el enlace si es seguro (http/https o ruta interna); si no, undefined */
export function safeHref(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const v = raw.trim();
  if (v.startsWith("/") && !v.startsWith("//")) return v;
  return isSafeHttpUrl(v) ? v : undefined;
}

/**
 * Para descargas que hace el SERVIDOR (imagen para redes): solo https y
 * nunca direcciones internas (evita SSRF).
 */
export function isSafeServerFetchUrl(raw: string | null | undefined): boolean {
  if (!isSafeHttpUrl(raw, { httpsOnly: true })) return false;
  const host = new URL(raw!.trim()).hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local")) return false;
  // IPs literales privadas / reservadas
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    const [a, b] = host.split(".").map(Number);
    if (a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224) return false;
  }
  if (host.includes(":")) return false; // IPv6 literal
  return true;
}

// ---------------------------------------------------------------------------
// Archivos: se identifica el tipo por su CONTENIDO (firma), no por la extensión
// ---------------------------------------------------------------------------
export type ReceiptType = "image/jpeg" | "image/png" | "image/webp" | "application/pdf";

export function sniffFileType(bytes: Uint8Array): ReceiptType | null {
  const b = bytes;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "image/png";
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  if (b.length >= 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d) return "application/pdf";
  return null;
}

// ---------------------------------------------------------------------------
// Validación de la compra (esquema en el servidor)
// ---------------------------------------------------------------------------
export const PAY_METHODS = ["nequi", "daviplata", "breb", "bancolombia", "cash"] as const;
export type PayMethodInput = (typeof PAY_METHODS)[number];

export interface OrderInput {
  raffleId: string;
  method: PayMethodInput;
  plan: "full" | "partial";
  amountDeclared: number | null;
  name: string;
  nationalId: string;
  phone: string;
  numbers: number[];
}

export const LIMITS = {
  maxNumbers: 500, // tope absoluto; además cada rifa tiene su propio máximo en la BD
  maxNumberValue: 99_999,
  nameMin: 5,
  nameMax: 80,
  maxAmount: 1_000_000_000,
} as const;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID_RE.test(v);

export function normalizePhone(raw: unknown): string {
  let p = String(raw ?? "").replace(/\D/g, "");
  if (p.length === 12 && p.startsWith("57")) p = p.slice(2);
  return p;
}

export function normalizeNationalId(raw: unknown): string {
  return String(raw ?? "").replace(/[^0-9A-Za-z]/g, "").toUpperCase();
}

export type OrderValidation = { ok: true; value: OrderInput } | { ok: false; code: string };

/** Recibe los campos crudos del formulario y devuelve datos limpios o un código de error */
export function validateOrderInput(raw: Record<string, unknown>): OrderValidation {
  const raffleId = String(raw.raffleId ?? "");
  const method = String(raw.method ?? "");
  if (!isUuid(raffleId) || !(PAY_METHODS as readonly string[]).includes(method)) return { ok: false, code: "INVALID_REQUEST" };

  const plan = raw.plan === "partial" ? "partial" : "full";

  const nameRaw = String(raw.name ?? "");
  if (nameRaw.length > LIMITS.nameMax * 2) return { ok: false, code: "INVALID_BUYER_NAME" };
  const name = nameRaw.replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim();
  if (name.length < LIMITS.nameMin || name.length > LIMITS.nameMax || !name.includes(" ")) return { ok: false, code: "INVALID_BUYER_NAME" };

  const nationalId = normalizeNationalId(raw.nationalId);
  if (!/^[0-9A-Z]{5,15}$/.test(nationalId)) return { ok: false, code: "INVALID_BUYER_ID" };

  const phone = normalizePhone(raw.phone);
  if (!/^3\d{9}$/.test(phone)) return { ok: false, code: "INVALID_BUYER_PHONE" };

  let numbers: unknown;
  const numbersRaw = String(raw.numbers ?? "[]");
  if (numbersRaw.length > 20_000) return { ok: false, code: "TOO_MANY_NUMBERS" };
  try {
    numbers = JSON.parse(numbersRaw);
  } catch {
    return { ok: false, code: "NO_NUMBERS" };
  }
  if (!Array.isArray(numbers) || numbers.length === 0) return { ok: false, code: "NO_NUMBERS" };
  if (numbers.length > LIMITS.maxNumbers) return { ok: false, code: "TOO_MANY_NUMBERS" };
  if (!numbers.every((n) => Number.isInteger(n) && n >= 0 && n <= LIMITS.maxNumberValue)) return { ok: false, code: "NO_NUMBERS" };
  const unique = [...new Set(numbers as number[])];

  let amountDeclared: number | null = null;
  if (plan === "partial") {
    const a = Number(raw.amountDeclared);
    if (!Number.isFinite(a) || a <= 0 || a > LIMITS.maxAmount) return { ok: false, code: "INVALID_PARTIAL_AMOUNT" };
    amountDeclared = Math.round(a);
  }

  return { ok: true, value: { raffleId, method: method as PayMethodInput, plan, amountDeclared, name, nationalId, phone, numbers: unique } };
}
