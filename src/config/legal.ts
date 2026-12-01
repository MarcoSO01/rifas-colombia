/**
 * DATOS LEGALES DEL RESPONSABLE Y VERSIONES DE LOS DOCUMENTOS
 *
 * ⚠ Reemplaza cada "[COMPLETAR …]" con los datos reales. No inventes datos:
 *   si un campo no aplica (por ejemplo, no tienes NIT porque vendes como persona
 *   natural), escribe tu número de cédula/RUT en su lugar y pídele a tu abogado
 *   que lo revise.
 *
 * Cada vez que cambies el TEXTO de un documento legal, sube su versión y la
 * fecha: así queda registro de qué versión aceptó cada comprador.
 */

export const EMPRESA = {
  nombreComercial: "Iñistare Sorteos",
  razonSocial: "[COMPLETAR: razón social o nombre completo del responsable]",
  nit: "[COMPLETAR: NIT o cédula/RUT]",
  direccion: "[COMPLETAR: dirección física]",
  ciudad: "[COMPLETAR: ciudad y departamento]",
  correo: "[COMPLETAR: correo para PQR y datos personales]",
  telefono: "[COMPLETAR: teléfono o WhatsApp de atención]",
  /** Autorización de la rifa: Coljuegos o la entidad territorial (Ley 643 de 2001, art. 28) */
  autorizacionRifas: "[COMPLETAR: número y fecha del acto de autorización de cada rifa, y entidad que la expidió]",
} as const;

export type LegalDocId = "privacidad" | "terminos" | "reembolsos" | "cookies";

export const LEGAL_DOCS: Record<LegalDocId, { titulo: string; version: string; actualizado: string; ruta: string }> = {
  privacidad: { titulo: "Política de tratamiento de datos personales", version: "1.0", actualizado: "2026-11-30", ruta: "/legal/privacidad" },
  terminos: { titulo: "Términos y condiciones / Reglamento de participación", version: "1.0", actualizado: "2026-11-30", ruta: "/legal/terminos" },
  reembolsos: { titulo: "Política de reembolsos, retracto y reversión del pago", version: "1.0", actualizado: "2026-11-30", ruta: "/legal/reembolsos" },
  cookies: { titulo: "Política de cookies y almacenamiento local", version: "1.0", actualizado: "2026-11-30", ruta: "/legal/cookies" },
};

/** Plazos de conservación (también se usan en la política de privacidad) */
export const RETENCION = {
  comprobantesDiasTrasSorteo: 90,
  comprasMesesTrasSorteo: 24,
  eventosSeguridadDias: 90,
  limitesPeticionesHoras: 24,
  mensajesWhatsAppDias: 90,
} as const;

export const isPlaceholder = (v: string) => v.startsWith("[COMPLETAR");
