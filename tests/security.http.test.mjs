/**
 * Pruebas de seguridad contra la app corriendo en local (NUNCA contra producción).
 *
 *   1. npm run build && npx next start -p 3100
 *   2. npm run test:security          (usa BASE_URL=http://localhost:3100)
 *
 * Son pruebas NO destructivas: ninguna crea compras reales ni modifica datos
 * (las compras de prueba usan una rifa que no existe y fallan a propósito).
 * Cada prueba usa una IP falsa distinta (X-Forwarded-For) para no gastar el
 * límite de peticiones de las demás; en Vercel ese encabezado lo pone Vercel
 * y no se puede falsificar.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
if (/vercel\.app|https:\/\//.test(BASE) && !process.env.ALLOW_REMOTE) {
  throw new Error("Estas pruebas son para local/staging. No las corras contra producción.");
}

// Lee la URL y la clave PÚBLICA (anon) de .env.local para probar el acceso directo a Supabase
function loadEnv() {
  const env = { ...process.env };
  if (existsSync(".env.local")) {
    for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !env[m[1]]) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
  return env;
}
const ENV = loadEnv();
const SB_URL = ENV.NEXT_PUBLIC_SUPABASE_URL;
const SB_ANON = ENV.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const fakeIp = () => `10.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`;
const randomCedula = () => String(Math.floor(1e9 + Math.random() * 8e9));
const randomPhone = () => "3" + String(Math.floor(1e8 + Math.random() * 8e8)).padStart(9, "0");

function orderForm(overrides = {}, file) {
  const f = new FormData();
  const base = {
    raffleId: randomUUID(), // rifa inexistente → la compra nunca se crea
    method: "nequi",
    plan: "full",
    name: "Prueba Seguridad",
    nationalId: randomCedula(),
    phone: randomPhone(),
    numbers: JSON.stringify([1, 2]),
    adult: "true",
    consentTerms: "true",
    consentPrivacy: "true",
    ...overrides,
  };
  for (const [k, v] of Object.entries(base)) f.set(k, v);
  if (file) f.set("receipt", file);
  return f;
}

// ---------------------------------------------------------------------------
// Fase 4: cabeceras de seguridad
// ---------------------------------------------------------------------------
test("cabeceras de seguridad en la página principal", async () => {
  const res = await fetch(`${BASE}/`, { redirect: "manual" });
  const h = res.headers;
  assert.ok(h.get("content-security-policy"), "falta Content-Security-Policy");
  assert.match(h.get("content-security-policy") ?? "", /frame-ancestors 'none'/);
  assert.equal(h.get("x-frame-options"), "DENY");
  assert.equal(h.get("x-content-type-options"), "nosniff");
  assert.ok(h.get("referrer-policy"), "falta Referrer-Policy");
  assert.ok(h.get("permissions-policy"), "falta Permissions-Policy");
  assert.match(h.get("strict-transport-security") ?? "", /max-age=\d{7,}/);
  assert.equal(h.get("x-powered-by"), null, "no se debe anunciar el framework");
});

// ---------------------------------------------------------------------------
// Fase 2: rutas de administración sin sesión
// ---------------------------------------------------------------------------
test("/admin sin sesión redirige al login", async () => {
  const res = await fetch(`${BASE}/admin`, { redirect: "manual" });
  assert.ok([302, 303, 307, 308].includes(res.status), `status ${res.status}`);
  assert.match(res.headers.get("location") ?? "", /\/login/);
});

test("API de admin sin sesión responde 401/403", async () => {
  const report = await fetch(`${BASE}/api/admin/report?raffleId=all`);
  assert.ok([401, 403].includes(report.status), `report ${report.status}`);

  for (const path of ["/api/admin/reminders", "/api/admin/social/publish"]) {
    const res = await fetch(`${BASE}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: BASE },
      body: JSON.stringify({ raffleId: randomUUID(), kind: "draw_reminder" }),
    });
    assert.ok([401, 403].includes(res.status), `${path} ${res.status}`);
  }
});

// ---------------------------------------------------------------------------
// Fase 2: CSRF — peticiones que cambian estado desde otro sitio
// ---------------------------------------------------------------------------
test("POST desde otro sitio (Origin ajeno) se rechaza con 403", async () => {
  for (const path of ["/api/lookup", "/api/orders", "/api/privacy", "/api/admin/reminders", "/api/admin/privacy", "/auth/signout"]) {
    const res = await fetch(`${BASE}${path}`, {
      method: "POST",
      redirect: "manual",
      headers: { origin: "https://sitio-malicioso.example", "content-type": "text/plain", "x-forwarded-for": fakeIp() },
      body: JSON.stringify({ nationalId: randomCedula(), phone: randomPhone() }),
    });
    assert.equal(res.status, 403, `${path} respondió ${res.status}`);
  }
});

// ---------------------------------------------------------------------------
// Fase 2: redirección abierta
// ---------------------------------------------------------------------------
test("login no acepta ?next= hacia otro dominio", async () => {
  for (const evil of ["//sitio-malicioso.example", "/\\sitio-malicioso.example", "https://sitio-malicioso.example"]) {
    const res = await fetch(`${BASE}/login?next=${encodeURIComponent(evil)}`, { redirect: "manual" });
    const html = await res.text();
    // Next.js guarda la URL visitada en sus datos internos (inofensivo); lo que importa
    // es el destino que recibe el botón de Google, que debe quedar en una ruta interna.
    assert.ok(!html.includes('\\"next\\":\\"' + evil.replace(/\\/g, "\\\\")), `el destino ${evil} llegó al botón de login`);
    assert.ok(html.includes('\\"next\\":\\"/admin\\"'), "el botón no quedó apuntando a /admin");
  }
});

// ---------------------------------------------------------------------------
// Fase 3: subida de archivos
// ---------------------------------------------------------------------------
test("comprobante falso (texto disfrazado de PNG) se rechaza", async () => {
  const fake = new File(["esto no es una imagen <script>alert(1)</script>"], "comprobante.png", { type: "image/png" });
  const res = await fetch(`${BASE}/api/orders`, {
    method: "POST",
    headers: { origin: BASE, "x-forwarded-for": fakeIp() },
    body: orderForm({}, fake),
  });
  const json = await res.json();
  assert.equal(res.status, 400);
  assert.equal(json.error, "INVALID_FILE", `respondió ${json.error}`);
});

test("archivo de tipo no permitido (.html) se rechaza", async () => {
  const html = new File(["<html><script>alert(1)</script></html>"], "x.html", { type: "text/html" });
  const res = await fetch(`${BASE}/api/orders`, {
    method: "POST",
    headers: { origin: BASE, "x-forwarded-for": fakeIp() },
    body: orderForm({}, html),
  });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, "INVALID_FILE");
});

// ---------------------------------------------------------------------------
// Fase 3: validación de entradas en el servidor
// ---------------------------------------------------------------------------
test("lista gigante de números se rechaza antes de tocar la base de datos", async () => {
  const numbers = JSON.stringify(Array.from({ length: 5000 }, (_, i) => i));
  const res = await fetch(`${BASE}/api/orders`, {
    method: "POST",
    headers: { origin: BASE, "x-forwarded-for": fakeIp() },
    body: orderForm({ method: "cash", numbers }),
  });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, "TOO_MANY_NUMBERS");
});

test("nombre de 500 caracteres se rechaza", async () => {
  const res = await fetch(`${BASE}/api/orders`, {
    method: "POST",
    headers: { origin: BASE, "x-forwarded-for": fakeIp() },
    body: orderForm({ method: "cash", name: "A ".repeat(250) }),
  });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, "INVALID_BUYER_NAME");
});

test("inyección SQL en la consulta no rompe nada ni devuelve datos", async () => {
  const res = await fetch(`${BASE}/api/lookup`, {
    method: "POST",
    headers: { origin: BASE, "content-type": "application/json", "x-forwarded-for": fakeIp() },
    body: JSON.stringify({ nationalId: "1' OR '1'='1", phone: "3001234567' OR 1=1 --" }),
  });
  assert.ok(res.status < 500, `error del servidor ${res.status}`);
  const json = await res.json();
  assert.ok(!json.orders?.length, "devolvió compras con una inyección");
});

// ---------------------------------------------------------------------------
// Fase 4: límites de peticiones
// ---------------------------------------------------------------------------
test("consulta de boletas: se bloquea al superar el límite por IP", async () => {
  const ip = fakeIp();
  let last = 0;
  for (let i = 0; i < 17; i++) {
    const res = await fetch(`${BASE}/api/lookup`, {
      method: "POST",
      headers: { origin: BASE, "content-type": "application/json", "x-forwarded-for": ip },
      body: JSON.stringify({ nationalId: randomCedula(), phone: randomPhone() }),
    });
    last = res.status;
    if (last === 429) break;
  }
  assert.equal(last, 429);
});

test("consulta de boletas: se bloquea al probar la misma cédula desde muchas IP", async () => {
  const cedula = randomCedula();
  let last = 0;
  for (let i = 0; i < 12; i++) {
    const res = await fetch(`${BASE}/api/lookup`, {
      method: "POST",
      headers: { origin: BASE, "content-type": "application/json", "x-forwarded-for": fakeIp() },
      body: JSON.stringify({ nationalId: cedula, phone: randomPhone() }),
    });
    last = res.status;
    if (last === 429) break;
  }
  assert.equal(last, 429);
});

// ---------------------------------------------------------------------------
// Fase 3: imagen para redes con un id inválido
// ---------------------------------------------------------------------------
test("share-image con id inválido responde 404 sin error interno", async () => {
  const res = await fetch(`${BASE}/api/share-image/'%20or%201=1--`);
  assert.equal(res.status, 404);
});

// ---------------------------------------------------------------------------
// Fase 3: acceso DIRECTO a Supabase con la clave pública (lo que tendría un atacante)
// Solo lecturas y llamadas que deben fallar: no modifica nada.
// ---------------------------------------------------------------------------
const sb = (path, init = {}) =>
  fetch(`${SB_URL}${path}`, {
    ...init,
    headers: { apikey: SB_ANON, authorization: `Bearer ${SB_ANON}`, "content-type": "application/json", ...(init.headers ?? {}) },
  });

test("Supabase (anon): no se pueden leer tablas privadas", { skip: !SB_URL || !SB_ANON }, async () => {
  for (const table of [
    "transactions", "users", "transaction_payments", "notifications", "whatsapp_outbox",
    "rate_limits", "admin_emails", "bot_status", "security_events",
  ]) {
    const res = await sb(`/rest/v1/${table}?select=*&limit=5`);
    const body = await res.json().catch(() => null);
    const rows = Array.isArray(body) ? body.length : 0;
    assert.equal(rows, 0, `${table}: el público pudo leer ${rows} filas`);
  }
});

test("Supabase (anon): no ve rifas en borrador", { skip: !SB_URL || !SB_ANON }, async () => {
  const res = await sb(`/rest/v1/raffles?select=id&status=eq.draft`);
  const body = await res.json();
  assert.equal(Array.isArray(body) ? body.length : 0, 0);
});

test("Supabase (anon): no puede ejecutar funciones de admin ni de servidor", { skip: !SB_URL || !SB_ANON }, async () => {
  const calls = [
    ["admin_approve", { p_tx: randomUUID() }],
    ["admin_reject", { p_tx: randomUUID() }],
    ["admin_register_payment", { p_tx: randomUUID(), p_amount: 1000, p_method: "cash" }],
    ["admin_extend", { p_tx: randomUUID() }],
    ["hit_rate_limit", { p_key: "x", p_max: 1, p_window_minutes: 1 }],
    ["create_guest_order", {
      p_raffle_id: randomUUID(), p_numbers: [1], p_method: "cash", p_plan: "full", p_amount_declared: null,
      p_receipt_path: null, p_buyer_name: "Prueba Seguridad", p_buyer_national_id: "123456789", p_buyer_phone: "3001234567",
    }],
  ];
  for (const [fn, args] of calls) {
    const res = await sb(`/rest/v1/rpc/${fn}`, { method: "POST", body: JSON.stringify(args) });
    assert.ok(res.status >= 400, `${fn}: el público pudo ejecutarla (status ${res.status})`);
  }
});

test("Supabase (anon): no puede listar ni descargar comprobantes", { skip: !SB_URL || !SB_ANON }, async () => {
  const list = await sb(`/storage/v1/object/list/receipts`, { method: "POST", body: JSON.stringify({ prefix: "guest", limit: 10 }) });
  const body = await list.json().catch(() => null);
  assert.ok(!Array.isArray(body) || body.length === 0, "el público pudo listar comprobantes");
  const get = await sb(`/storage/v1/object/receipts/guest/cualquiera.png`);
  assert.ok(get.status >= 400);
});

// ---------------------------------------------------------------------------
// Cumplimiento: consentimientos, centro de privacidad y documentos legales
// ---------------------------------------------------------------------------
test("compra sin confirmar mayoría de edad se rechaza (ADULT_REQUIRED)", async () => {
  const res = await fetch(`${BASE}/api/orders`, {
    method: "POST",
    headers: { origin: BASE, "x-forwarded-for": fakeIp() },
    body: orderForm({ method: "cash", adult: "false" }),
  });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, "ADULT_REQUIRED");
});

test("compra sin aceptar reglamento o política de datos se rechaza (CONSENT_REQUIRED)", async () => {
  for (const missing of ["consentTerms", "consentPrivacy"]) {
    const res = await fetch(`${BASE}/api/orders`, {
      method: "POST",
      headers: { origin: BASE, "x-forwarded-for": fakeIp() },
      body: orderForm({ method: "cash", [missing]: "false" }),
    });
    assert.equal(res.status, 400, missing);
    assert.equal((await res.json()).error, "CONSENT_REQUIRED", missing);
  }
});

test("centro de privacidad: valida datos y no revela nada de quien no compró", async () => {
  const bad = await fetch(`${BASE}/api/privacy`, {
    method: "POST",
    headers: { origin: BASE, "content-type": "application/json", "x-forwarded-for": fakeIp() },
    body: JSON.stringify({ action: "export", nationalId: "x", phone: "1" }),
  });
  assert.equal(bad.status, 400);
  const none = await fetch(`${BASE}/api/privacy`, {
    method: "POST",
    headers: { origin: BASE, "content-type": "application/json", "x-forwarded-for": fakeIp() },
    body: JSON.stringify({ action: "export", nationalId: randomCedula(), phone: randomPhone() }),
  });
  assert.equal(none.status, 404);
  assert.equal((await none.json()).error, "NO_DATA");
});

test("API de privacidad del admin sin sesión responde 401", async () => {
  const res = await fetch(`${BASE}/api/admin/privacy`, {
    method: "POST",
    headers: { origin: BASE, "content-type": "application/json" },
    body: JSON.stringify({ action: "purge_receipts" }),
  });
  assert.equal(res.status, 401);
});

test("los 4 documentos legales y contacto existen, con versión y fecha", async () => {
  for (const path of ["/legal/privacidad", "/legal/terminos", "/legal/reembolsos", "/legal/cookies", "/contacto"]) {
    const res = await fetch(`${BASE}${path}`);
    assert.equal(res.status, 200, path);
    const html = await res.text();
    if (path.startsWith("/legal")) {
      assert.match(html, /Versión\s*(<!-- -->)?\s*\d+\.\d+/, `${path} sin versión`);
      assert.match(html, /\d{4}-\d{2}-\d{2}/, `${path} sin fecha`);
    }
  }
});

test("el pie de página enlaza los documentos legales y la configuración de cookies", async () => {
  const html = await (await fetch(`${BASE}/`)).text();
  for (const href of ["/legal/terminos", "/legal/privacidad", "/legal/reembolsos", "/legal/cookies", "/contacto"]) {
    assert.ok(html.includes(`href="${href}"`), `falta enlace a ${href}`);
  }
  assert.ok(html.includes("Preferencias de cookies"));
  assert.ok(html.includes('href="#contenido"'), "falta el enlace para saltar al contenido");
});

test("la página /perfil de la versión 1 (pedía fecha de nacimiento) ya no existe", async () => {
  const res = await fetch(`${BASE}/perfil`, { redirect: "manual" });
  assert.equal(res.status, 404);
});
