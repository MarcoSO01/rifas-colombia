"use client";

import { useState } from "react";
import { toast } from "sonner";
import { BellOff, BellRing, Download, Loader2, Send, ShieldCheck } from "lucide-react";
import { friendlyError } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const KINDS = [
  { id: "query", label: "Consultar qué datos tienen de mí" },
  { id: "correct", label: "Corregir mis datos" },
  { id: "delete", label: "Eliminar mis datos" },
  { id: "revoke", label: "Revocar mi autorización" },
  { id: "complaint", label: "Presentar un reclamo" },
] as const;

/** Centro de privacidad: derechos del titular sin crear cuenta (cédula + celular de una compra) */
export function PrivacyCenter() {
  const [nationalId, setNationalId] = useState("");
  const [phone, setPhone] = useState("");
  const [kind, setKind] = useState<(typeof KINDS)[number]["id"]>("query");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  const call = async (action: string, extra: Record<string, unknown> = {}) => {
    if (!nationalId.trim() || !phone.trim()) {
      toast.error("Escribe tu cédula y tu celular.");
      setStatus("Escribe tu cédula y tu celular.");
      return null;
    }
    setBusy(action);
    setStatus("");
    try {
      const res = await fetch("/api/privacy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, nationalId: nationalId.replace(/[.\s-]/g, ""), phone, ...extra }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "UNKNOWN_ERROR");
      return json;
    } catch (e) {
      const msg = friendlyError(e);
      toast.error(msg);
      setStatus(msg);
      return null;
    } finally {
      setBusy(null);
    }
  };

  const exportData = async () => {
    const data = await call("export");
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `mis-datos-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setStatus("Descargamos un archivo con todos tus datos.");
  };

  const optout = async (off: boolean) => {
    const data = await call(off ? "optout" : "optin");
    if (data) {
      const msg = off ? "Listo: ya no te enviaremos recordatorios por WhatsApp." : "Listo: volverás a recibir recordatorios.";
      toast.success(msg);
      setStatus(msg);
    }
  };

  const request = async (e: React.FormEvent) => {
    e.preventDefault();
    const data = await call("request", { kind, message });
    if (data) {
      const msg = `Recibimos tu solicitud #${data.requestId}. Te responderemos por WhatsApp en máximo ${kind === "query" ? "10" : "15"} días hábiles.`;
      toast.success(msg);
      setStatus(msg);
      setMessage("");
    }
  };

  return (
    <Card id="privacidad" className="scroll-mt-24">
      <CardHeader>
        <h2 className="flex items-center gap-2 font-display text-lg font-bold leading-tight"><ShieldCheck className="h-5 w-5 text-emerald-400" aria-hidden /> Centro de privacidad</h2>
        <CardDescription>
          Ejerce tus derechos sobre tus datos personales (Ley 1581 de 2012) con la cédula y el celular que usaste al comprar.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="pc-cc">Número de identificación</Label>
            <Input id="pc-cc" inputMode="numeric" autoComplete="off" value={nationalId} onChange={(e) => setNationalId(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pc-cel">Celular</Label>
            <Input id="pc-cel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={exportData} disabled={!!busy}>
            {busy === "export" ? <Loader2 className="animate-spin" aria-hidden /> : <Download aria-hidden />} Descargar mis datos
          </Button>
          <Button type="button" variant="outline" onClick={() => optout(true)} disabled={!!busy}>
            {busy === "optout" ? <Loader2 className="animate-spin" aria-hidden /> : <BellOff aria-hidden />} No recibir recordatorios
          </Button>
          <Button type="button" variant="ghost" onClick={() => optout(false)} disabled={!!busy}>
            {busy === "optin" ? <Loader2 className="animate-spin" aria-hidden /> : <BellRing aria-hidden />} Volver a recibirlos
          </Button>
        </div>

        <form onSubmit={request} className="space-y-3 rounded-2xl border border-white/10 bg-black/20 p-4">
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">Enviar una solicitud</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {KINDS.map((k) => (
                <label key={k.id} className="flex items-center gap-2 text-sm">
                  <input type="radio" name="kind" value={k.id} checked={kind === k.id} onChange={() => setKind(k.id)} className="h-4 w-4 accent-[#e10600]" />
                  {k.label}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="space-y-1.5">
            <Label htmlFor="pc-msg">Detalle (opcional)</Label>
            <Textarea id="pc-msg" maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Ej.: mi nombre está mal escrito, el correcto es…" />
          </div>
          <Button type="submit" disabled={!!busy}>
            {busy === "request" ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />} Enviar solicitud
          </Button>
        </form>
        <p role="status" aria-live="polite" className="text-sm text-emerald-200">{status}</p>
      </CardContent>
    </Card>
  );
}
