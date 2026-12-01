/**
 * ÚNICA fórmula de precio de la app. La usan el checkout (lo que ve el comprador)
 * y el servidor (para comprobar que la base de datos cobró lo mismo).
 * La función SQL create_guest_order aplica exactamente: ticket_price × cantidad.
 * No hay impuestos, comisiones ni cargos adicionales.
 */
export function orderTotal(ticketPrice: number, count: number): number {
  if (!Number.isFinite(ticketPrice) || ticketPrice < 0 || !Number.isInteger(count) || count < 0) return 0;
  return Math.round(ticketPrice * count);
}

/** Abono mínimo permitido (la BD aplica la misma regla: ceil(total × % / 100)) */
export function minPartialAmount(total: number, minPercent: number): number {
  return Math.ceil((total * minPercent) / 100);
}
