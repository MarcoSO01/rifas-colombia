import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { EMPRESA, LEGAL_DOCS, isPlaceholder, type LegalDocId } from "@/config/legal";

/** Marco común de los documentos legales: versión, fecha y aviso de borrador */
export function LegalPage({ doc, children }: { doc: LegalDocId; children: React.ReactNode }) {
  const d = LEGAL_DOCS[doc];
  return (
    <article className="container max-w-3xl space-y-6 py-8">
      <header className="space-y-2">
        <h1 className="font-display text-3xl font-black">{d.titulo}</h1>
        <p className="text-sm text-zinc-400">
          Versión {d.version} · Última actualización: <time dateTime={d.actualizado}>{d.actualizado}</time> · Responsable: {EMPRESA.nombreComercial}
        </p>
        <p className="flex gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 p-3 text-sm text-amber-100" role="note">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          Borrador pendiente de revisión por un abogado. Los datos marcados como [COMPLETAR] deben llenarse antes de publicarse como definitivos.
        </p>
      </header>
      <div className="legal-prose space-y-4 text-[15px] leading-relaxed text-zinc-200">{children}</div>
      <footer className="border-t border-white/10 pt-4 text-sm text-zinc-400">
        Otros documentos:{" "}
        {Object.entries(LEGAL_DOCS).filter(([k]) => k !== doc).map(([k, v], i) => (
          <span key={k}>{i > 0 && " · "}<Link href={v.ruta} className="underline underline-offset-2 hover:text-white">{v.titulo}</Link></span>
        ))}
      </footer>
    </article>
  );
}

/** Muestra un dato de la empresa resaltando si falta completarlo */
export function Dato({ v }: { v: string }) {
  return isPlaceholder(v) ? <mark className="rounded bg-amber-300/90 px-1 text-black">{v}</mark> : <>{v}</>;
}

export function ResponsableBlock() {
  return (
    <ul className="list-disc space-y-1 pl-5">
      <li>Nombre comercial: {EMPRESA.nombreComercial}</li>
      <li>Razón social / nombre: <Dato v={EMPRESA.razonSocial} /></li>
      <li>NIT / identificación: <Dato v={EMPRESA.nit} /></li>
      <li>Dirección: <Dato v={EMPRESA.direccion} /> — <Dato v={EMPRESA.ciudad} /></li>
      <li>Correo: <Dato v={EMPRESA.correo} /></li>
      <li>Teléfono / WhatsApp: <Dato v={EMPRESA.telefono} /></li>
    </ul>
  );
}
