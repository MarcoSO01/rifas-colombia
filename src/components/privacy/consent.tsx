"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Cookie, Settings2 } from "lucide-react";
import { LEGAL_DOCS } from "@/config/legal";
import { Button } from "@/components/ui/button";

/**
 * Preferencias de cookies y contenido de terceros.
 *  - "necesarias": siempre activas (sesión del admin, tus números en este celular, esta preferencia).
 *  - "multimedia": videos de YouTube, TikTok, Instagram, Facebook, Vimeo y Google Drive. Esos
 *    servicios pueden poner sus propias cookies, así que NO se cargan hasta que aceptes.
 * No usamos analítica, publicidad ni píxeles de seguimiento.
 */
const KEY = "inistare:consent";
const VERSION = LEGAL_DOCS.cookies.version;

interface Choice { multimedia: boolean; date: string; version: string }
interface Ctx {
  choice: Choice | null;
  ready: boolean;
  multimedia: boolean;
  save: (multimedia: boolean) => void;
  openSettings: () => void;
}

const ConsentContext = createContext<Ctx>({ choice: null, ready: false, multimedia: false, save: () => {}, openSettings: () => {} });
export const useConsent = () => useContext(ConsentContext);

export function ConsentProvider({ children }: { children: React.ReactNode }) {
  const [choice, setChoice] = useState<Choice | null>(null);
  const [ready, setReady] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Choice | null;
      // Si cambia la versión de la política, se vuelve a preguntar
      if (saved && saved.version === VERSION) setChoice(saved);
    } catch {}
    setReady(true);
  }, []);

  const save = useCallback((multimedia: boolean) => {
    const c = { multimedia, date: new Date().toISOString(), version: VERSION };
    setChoice(c);
    setSettingsOpen(false);
    try {
      localStorage.setItem(KEY, JSON.stringify(c));
    } catch {}
  }, []);

  const openSettings = useCallback(() => setSettingsOpen(true), []);

  return (
    <ConsentContext.Provider value={{ choice, ready, multimedia: Boolean(choice?.multimedia), save, openSettings }}>
      {children}
      {ready && (!choice || settingsOpen) && (
        <ConsentBanner initial={choice?.multimedia ?? false} detailed={settingsOpen} onSave={save} onClose={choice ? () => setSettingsOpen(false) : undefined} />
      )}
    </ConsentContext.Provider>
  );
}

function ConsentBanner({ initial, detailed, onSave, onClose }: { initial: boolean; detailed: boolean; onSave: (m: boolean) => void; onClose?: () => void }) {
  const [showDetails, setShowDetails] = useState(detailed);
  const [multimedia, setMultimedia] = useState(initial);
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (detailed) ref.current?.querySelector<HTMLElement>("button, input")?.focus();
  }, [detailed]);

  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      ref={ref}
      role="region"
      aria-labelledby={titleId}
      className="fixed inset-x-2 bottom-2 z-[60] mx-auto max-w-2xl rounded-2xl border border-white/15 bg-zinc-900/95 p-4 shadow-2xl backdrop-blur-xl sm:bottom-4 sm:p-5"
    >
      <h2 id={titleId} className="flex items-center gap-2 font-display text-base font-bold">
        <Cookie className="h-5 w-5 text-brand-400" aria-hidden /> Cookies y contenido de terceros
      </h2>
      <p className="mt-1 text-sm text-zinc-300">
        Usamos solo lo necesario para que la página funcione. Los videos de YouTube, TikTok, Instagram, Facebook, Vimeo y
        Google Drive pueden poner sus propias cookies: no los cargamos sin tu permiso. No usamos publicidad ni analítica.{" "}
        <Link href={LEGAL_DOCS.cookies.ruta} className="underline underline-offset-2 hover:text-white">Política de cookies</Link>
      </p>

      {showDetails && (
        <fieldset className="mt-3 space-y-2 text-sm">
          <legend className="sr-only">Categorías</legend>
          <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-black/20 p-3">
            <input type="checkbox" checked disabled className="mt-0.5 h-4 w-4" />
            <span><b>Necesarias</b> (siempre activas): tu elección de cookies, los números que apartaste desde este celular y la sesión del administrador.</span>
          </label>
          <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-black/20 p-3">
            <input type="checkbox" checked={multimedia} onChange={(e) => setMultimedia(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#e10600]" />
            <span><b>Videos y contenido de terceros</b>: YouTube, TikTok, Instagram, Facebook, Vimeo y Google Drive.</span>
          </label>
        </fieldset>
      )}

      {/* "Aceptar" y "Rechazar" tienen el mismo tamaño y el mismo estilo */}
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <Button variant="outline" onClick={() => onSave(false)}>Rechazar</Button>
        <Button variant="outline" onClick={() => onSave(true)}>Aceptar</Button>
        {showDetails ? (
          <Button variant="outline" onClick={() => onSave(multimedia)}>Guardar selección</Button>
        ) : (
          <Button variant="outline" onClick={() => setShowDetails(true)}><Settings2 aria-hidden /> Configurar</Button>
        )}
      </div>
    </div>
  );
}

/** Enlace permanente (pie de página) para cambiar la elección */
export function CookieSettingsButton({ className }: { className?: string }) {
  const { openSettings } = useConsent();
  return (
    <button type="button" onClick={openSettings} className={className}>
      Preferencias de cookies
    </button>
  );
}

/**
 * Envuelve un reproductor de terceros: si no hay permiso, muestra un aviso y deja
 * cargar solo ese video o permitirlos todos.
 */
export function ThirdPartyNotice({ provider, onAllowOnce }: { provider: string; onAllowOnce: () => void }) {
  const { save } = useConsent();
  return (
    <div className="absolute inset-0 grid place-items-center bg-zinc-950 p-4 text-center">
      <div className="max-w-xs space-y-3">
        <p className="text-sm text-zinc-200">
          Este video lo muestra <b>{provider}</b>, que puede usar cookies. ¿Quieres cargarlo?
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button size="sm" variant="outline" onClick={onAllowOnce}>Ver solo este</Button>
          <Button size="sm" variant="outline" onClick={() => { save(true); onAllowOnce(); }}>Permitir siempre</Button>
        </div>
      </div>
    </div>
  );
}
