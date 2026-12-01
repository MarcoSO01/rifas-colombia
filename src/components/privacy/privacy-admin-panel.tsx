"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Eraser, Loader2, ShieldCheck, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export interface DataRequest {
  id: number; created_at: string; kind: "query" | "correct" | "delete" | "revoke" | "complaint";
  national_id: string; phone: string; message: string | null; status: "open" | "done" | "rejected";
  resolved_at: string | null; admin_note: string | null;
}

const KIND: Record<DataRequest["kind"], { label: string; days: number }> = {
  query: { label: "Consulta", days: 10 },
  correct: { label: "Corrección", days: 15 },
  delete: { label: "Eliminación", days: 15 },
  revoke: { label: "Revocatoria", days: 15 },
  complaint: { label: "Reclamo", days: 15 },
};

/** Suma días hábiles (lunes a viernes; no descuenta festivos: revísalos tú) */
function addBusinessDays(from: Date, days: number) {
  const d = new Date(from);
  let left = days;
  while (left > 0) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) left--;
  }
  return d;
}

const fmt = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeZone: "America/Bogota" });

export function PrivacyAdminPanel({ requests, missingMigration, optouts }: { requests: DataRequest[]; missingMigration: boolean; optouts: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  const call = async (key: string, payload: Record<string, unknown>, ok: (r: Record<string, number>) => string) => {
    setBusy(key);
    try {
      const res = await fetch("/api/admin/privacy", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Error");
      toast.success(ok(json));
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error");
    } finally {
      setBusy(null);
    }
  };

  const open = requests.filter((r) => r.status === "open");

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-emerald-400" /> Solicitudes de datos personales</CardTitle>
          <CardDescription>
            Ley 1581 de 2012: las consultas se responden en máximo 10 días hábiles y los reclamos (corrección, eliminación, revocatoria) en 15.
            Responde siempre al titular por WhatsApp o correo y luego márcala como atendida.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {missingMigration && (
            <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100">
              Falta ejecutar la migración <b>supabase/007_privacidad.sql</b> en Supabase.
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            Pendientes: <b className="text-foreground">{open.length}</b> · Personas que pidieron no recibir recordatorios: <b className="text-foreground">{optouts}</b>
          </p>
          {requests.length === 0 && !missingMigration && <p className="py-4 text-center text-sm text-muted-foreground">No hay solicitudes.</p>}
          <ul className="space-y-3">
            {requests.map((r) => {
              const due = addBusinessDays(new Date(r.created_at), KIND[r.kind].days);
              const late = r.status === "open" && due.getTime() < Date.now();
              return (
                <li key={r.id} className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <b>#{r.id} · {KIND[r.kind].label}</b>
                    <Badge variant={r.status === "open" ? (late ? "danger" : "info") : r.status === "done" ? "success" : "muted"}>
                      {r.status === "open" ? (late ? "Vencida" : "Pendiente") : r.status === "done" ? "Atendida" : "Rechazada"}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      Recibida {fmt.format(new Date(r.created_at))} · responder antes del {fmt.format(due)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm">C.C. {r.national_id} · Cel. {r.phone}</p>
                  {r.message && <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">“{r.message}”</p>}
                  {r.admin_note && <p className="mt-1 text-xs text-emerald-200">Nota: {r.admin_note}</p>}
                  {r.status === "open" && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {r.kind === "delete" && (
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={!!busy}
                          onClick={() => {
                            if (!confirm("Se anonimizarán sus compras cerradas y se borrarán sus comprobantes. Es irreversible. ¿Continuar?")) return;
                            void call(`a${r.id}`, { action: "anonymize", requestId: r.id, nationalId: r.national_id, phone: r.phone }, (x) =>
                              `Anonimizadas ${x.anonymized} compras · ${x.receiptsDeleted} comprobantes borrados` +
                              (x.activeKept ? ` · ${x.activeKept} compras activas se conservan hasta el sorteo` : ""));
                          }}
                        >
                          {busy === `a${r.id}` ? <Loader2 className="animate-spin" /> : <Eraser />} Anonimizar datos
                        </Button>
                      )}
                      <Button size="sm" variant="secondary" disabled={!!busy}
                        onClick={() => void call(`d${r.id}`, { action: "resolve", requestId: r.id, status: "done", note: prompt("Nota (qué respondiste):") ?? "" }, () => "Marcada como atendida")}>
                        <Check /> Marcar atendida
                      </Button>
                      <Button size="sm" variant="outline" disabled={!!busy}
                        onClick={() => void call(`r${r.id}`, { action: "resolve", requestId: r.id, status: "rejected", note: prompt("Motivo del rechazo:") ?? "" }, () => "Marcada como rechazada")}>
                        <X /> Rechazar
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Trash2 className="h-5 w-5 text-brand-400" /> Limpieza de comprobantes</CardTitle>
          <CardDescription>
            Borra las fotos de comprobantes de rifas finalizadas hace más de 90 días (las compras se conservan). Hazlo una vez al mes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" disabled={!!busy}
            onClick={() => confirm("¿Borrar los comprobantes de rifas finalizadas hace más de 90 días?") &&
              void call("purge", { action: "purge_receipts" }, (x) => `${x.deleted} comprobantes borrados`)}>
            {busy === "purge" ? <Loader2 className="animate-spin" /> : <Trash2 />} Borrar comprobantes viejos
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
