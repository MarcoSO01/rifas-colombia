/** El total mostrado = el total cobrado: misma fórmula en el navegador, el servidor y la BD */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { minPartialAmount, orderTotal } from "../src/lib/pricing.ts";

test("total = precio × cantidad, sin cargos adicionales", () => {
  assert.equal(orderTotal(10000, 1), 10000);
  assert.equal(orderTotal(10000, 3), 30000);
  assert.equal(orderTotal(2500, 0), 0);
  assert.equal(orderTotal(-1, 2), 0);
  assert.equal(orderTotal(10000, 1.5), 0);
});

test("abono mínimo = ceil(total × % / 100), igual que en la BD", () => {
  assert.equal(minPartialAmount(30000, 30), 9000);
  assert.equal(minPartialAmount(10001, 30), 3001);
});

test("el checkout usa la fórmula compartida (no calcula el precio por su cuenta)", () => {
  const src = readFileSync("src/components/checkout/checkout-dialog.tsx", "utf8");
  assert.match(src, /orderTotal\(raffle\.ticket_price, numbers\.length\)/);
  assert.doesNotMatch(src, /(comisi[oó]n|cargo|fee|iva|impuesto)\s*[:=]/i, "apareció un cargo adicional en el checkout");
});

test("la BD calcula el mismo total que se muestra (create_guest_order)", () => {
  const sql = readFileSync("supabase/005_reservas_sin_limite.sql", "utf8");
  assert.match(sql, /v_total := v_raffle\.ticket_price \* v_count;/);
  assert.match(sql, /ceil\(v_total \* v_raffle\.min_partial_percent \/ 100\.0\)/);
});

test("la barra de compra muestra el mismo total (precio × cantidad)", () => {
  const src = readFileSync("src/components/raffle/raffle-board.tsx", "utf8");
  assert.match(src, /sortedSelection\.length \* raffle\.ticket_price|orderTotal\(raffle\.ticket_price, sortedSelection\.length\)/);
});
