import { ShieldAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Admin · Seguridad" };
export const dynamic = "force-dynamic";

const LABEL: Record<string, string> = {
  csrf_blocked: "Petición desde otro sitio bloqueada",
  admin_denied: "Intento de entrar al admin sin permiso",
  rate_limited: "Bloqueo por demasiadas peticiones",
  validation_failed: "Datos inválidos",
  invalid_file: "Archivo rechazado",
  login_failed: "Inicio de sesión fallido",
  login_ok: "Inicio de sesión",
  role_changed: "Cambio de rol",
};

type Row = { id: number; created_at: string; event: string; ip: string | null; user_id: string | null; path: string | null; detail: Record<string, unknown> };

export default async function SecurityPage() {
  // La tabla solo la puede leer un admin (RLS); el layout ya verificó el rol
  const supabase = await createClient();
  const since = new Date(Date.now() - 7 * 86400_000).toISOString();
  const [{ data, error }, { data: weekRows }] = await Promise.all([
    supabase.from("security_events").select("*").order("created_at", { ascending: false }).limit(100),
    supabase.from("security_events").select("event").gte("created_at", since).limit(5000),
  ]);
  const rows = (data ?? []) as Row[];
  const counts = new Map<string, number>();
  for (const r of weekRows ?? []) counts.set(r.event, (counts.get(r.event) ?? 0) + 1);
  const fmt = new Intl.DateTimeFormat("es-CO", { dateStyle: "short", timeStyle: "medium", timeZone: "America/Bogota" });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><ShieldAlert className="h-5 w-5 text-brand-400" /> Actividad de seguridad</CardTitle>
        <CardDescription>Últimos 100 eventos. Se guardan 90 días. Nunca se registran contraseñas, claves ni archivos.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100">
            Falta ejecutar la migración <b>supabase/006_seguridad.sql</b> en Supabase.
          </p>
        )}
        {counts.size > 0 && (
          <div className="flex flex-wrap gap-2 text-xs">
            {[...counts.entries()].map(([k, v]) => (
              <span key={k} className="rounded-full border border-white/10 bg-white/5 px-3 py-1">
                {LABEL[k] ?? k}: <b>{v}</b> <span className="text-muted-foreground">(7 días)</span>
              </span>
            ))}
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase text-muted-foreground">
              <tr><th className="py-2 pr-3">Fecha</th><th className="pr-3">Evento</th><th className="pr-3">Ruta</th><th className="pr-3">IP</th><th>Detalle</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-white/5">
                  <td className="whitespace-nowrap py-2 pr-3 tabular-nums">{fmt.format(new Date(r.created_at))}</td>
                  <td className="pr-3">{LABEL[r.event] ?? r.event}</td>
                  <td className="pr-3 text-muted-foreground">{r.path}</td>
                  <td className="pr-3 tabular-nums text-muted-foreground">{r.ip}</td>
                  <td className="max-w-[280px] truncate text-xs text-muted-foreground">{JSON.stringify(r.detail)}</td>
                </tr>
              ))}
              {!rows.length && !error && (
                <tr><td colSpan={5} className="py-6 text-center text-muted-foreground">Sin eventos todavía.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
