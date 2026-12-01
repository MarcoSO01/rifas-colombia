/** Pruebas unitarias de src/lib/security.ts (no necesitan la app corriendo) */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  safeNextPath, isSameOrigin, isSafeHttpUrl, safeHref, isSafeServerFetchUrl, sniffFileType, validateOrderInput,
} from "../src/lib/security.ts";

test("safeNextPath: solo rutas internas", () => {
  assert.equal(safeNextPath("/admin"), "/admin");
  assert.equal(safeNextPath("/rifas/moto?x=1"), "/rifas/moto?x=1");
  for (const evil of ["//evil.com", "/\\evil.com", "https://evil.com", "javascript:alert(1)", "evil.com", "/\u0000x", "", null, undefined]) {
    assert.equal(safeNextPath(evil, "/"), "/", `aceptó ${String(evil)}`);
  }
});

test("isSameOrigin: CSRF", () => {
  assert.equal(isSameOrigin("https://rifas.vercel.app", "rifas.vercel.app"), true);
  assert.equal(isSameOrigin(null, "rifas.vercel.app"), true); // sin navegador = sin cookies de víctima
  assert.equal(isSameOrigin("https://evil.com", "rifas.vercel.app"), false);
  assert.equal(isSameOrigin("null", "rifas.vercel.app"), false);
  assert.equal(isSameOrigin("https://rifas.vercel.app.evil.com", "rifas.vercel.app"), false);
  assert.equal(isSameOrigin("https://midominio.com", "x.vercel.app", ["https://midominio.com"]), true);
});

test("isSafeHttpUrl / safeHref: bloquea javascript: y data:", () => {
  assert.equal(isSafeHttpUrl("https://youtube.com/watch?v=1"), true);
  for (const evil of ["javascript:alert(1)", " JaVaScRiPt:alert(1)", "data:text/html,<script>alert(1)</script>", "vbscript:x", "ftp://x"]) {
    assert.equal(isSafeHttpUrl(evil), false, evil);
    assert.equal(safeHref(evil), undefined, evil);
  }
  assert.equal(safeHref("/logo.png"), "/logo.png");
  assert.equal(safeHref("//evil.com"), undefined);
});

test("isSafeServerFetchUrl: evita SSRF a direcciones internas", () => {
  assert.equal(isSafeServerFetchUrl("https://abc.supabase.co/storage/v1/object/public/x.png"), true);
  for (const evil of [
    "http://abc.supabase.co/x.png", "https://localhost/x", "https://127.0.0.1/x", "https://10.0.0.5/x",
    "https://169.254.169.254/latest/meta-data", "https://192.168.1.1/x", "https://[::1]/x", "file:///etc/passwd",
  ]) {
    assert.equal(isSafeServerFetchUrl(evil), false, evil);
  }
});

test("sniffFileType: identifica por contenido, no por nombre", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
  const pdf = new TextEncoder().encode("%PDF-1.7\n...");
  const webp = new TextEncoder().encode("RIFF\u0000\u0000\u0000\u0000WEBPVP8 ");
  assert.equal(sniffFileType(png), "image/png");
  assert.equal(sniffFileType(jpg), "image/jpeg");
  assert.equal(sniffFileType(pdf), "application/pdf");
  assert.equal(sniffFileType(webp), "image/webp");
  for (const bad of ["<html><script>alert(1)</script>", "MZ\u0090\u0000", "<svg onload=alert(1)>", "GIF89a"]) {
    assert.equal(sniffFileType(new TextEncoder().encode(bad)), null, bad);
  }
});

const good = {
  raffleId: "6f1c2a7e-1b2c-4d3e-8f9a-0b1c2d3e4f5a", method: "nequi", plan: "full", amountDeclared: "",
  name: "Juan Pérez", nationalId: "1.234.567.890", phone: "+57 300 123 4567", numbers: "[1,2,2]",
};

test("validateOrderInput: datos correctos se normalizan", () => {
  const r = validateOrderInput(good);
  assert.equal(r.ok, true);
  assert.deepEqual(r.value.numbers, [1, 2]);
  assert.equal(r.value.phone, "3001234567");
  assert.equal(r.value.nationalId, "1234567890");
  assert.equal(r.value.amountDeclared, null, "en pago completo se ignora cualquier monto del cliente");
});

test("validateOrderInput: rechaza datos peligrosos o fuera de rango", () => {
  const cases = [
    [{ raffleId: "1 OR 1=1" }, "INVALID_REQUEST"],
    [{ method: "bitcoin" }, "INVALID_REQUEST"],
    [{ name: "A ".repeat(250) }, "INVALID_BUYER_NAME"],
    [{ name: "Juan" }, "INVALID_BUYER_NAME"],
    [{ nationalId: "<>'--;" }, "INVALID_BUYER_ID"],
    [{ phone: "12345" }, "INVALID_BUYER_PHONE"],
    [{ numbers: JSON.stringify(Array.from({ length: 501 }, (_, i) => i)) }, "TOO_MANY_NUMBERS"],
    [{ numbers: "[-1]" }, "NO_NUMBERS"],
    [{ numbers: "[1.5]" }, "NO_NUMBERS"],
    [{ numbers: "no-json" }, "NO_NUMBERS"],
    [{ plan: "partial", amountDeclared: "-5" }, "INVALID_PARTIAL_AMOUNT"],
    [{ plan: "partial", amountDeclared: "1e20" }, "INVALID_PARTIAL_AMOUNT"],
  ];
  for (const [over, code] of cases) {
    const r = validateOrderInput({ ...good, ...over });
    assert.equal(r.ok, false, JSON.stringify(over));
    assert.equal(r.code, code, JSON.stringify(over));
  }
});

test("validateOrderInput: una inyección SQL en la cédula queda reducida a letras y números", () => {
  const r = validateOrderInput({ ...good, nationalId: "1' OR '1'='1" });
  assert.equal(r.ok, true);
  assert.equal(r.value.nationalId, "1OR11");
});

test("validateOrderInput: quita < > del nombre (XSS en mensajes)", () => {
  const r = validateOrderInput({ ...good, name: "Ana <script>alert(1)</script> Gómez" });
  assert.equal(r.ok, true);
  assert.ok(!/[<>]/.test(r.value.name));
});
