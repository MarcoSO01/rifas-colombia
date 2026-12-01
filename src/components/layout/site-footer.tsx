import Link from "next/link";
import type { SiteSettings } from "@/lib/types";
import { EMPRESA, LEGAL_DOCS, isPlaceholder } from "@/config/legal";
import { SocialLinks } from "@/components/social/social-links";
import { CookieSettingsButton } from "@/components/privacy/consent";

const LINK = "underline-offset-2 hover:text-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded";

export function SiteFooter({ settings }: { settings: SiteSettings }) {
  const empresa = [
    !isPlaceholder(EMPRESA.razonSocial) && EMPRESA.razonSocial,
    !isPlaceholder(EMPRESA.nit) && `NIT ${EMPRESA.nit}`,
    !isPlaceholder(EMPRESA.ciudad) && EMPRESA.ciudad,
  ].filter(Boolean).join(" · ");

  return (
    <footer className="container space-y-4 border-t border-white/10 py-8 text-center text-xs text-zinc-400">
      <SocialLinks settings={settings} className="justify-center" />
      <nav aria-label="Documentos legales" className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-zinc-300">
        <Link href={LEGAL_DOCS.terminos.ruta} className={LINK}>Términos y reglamento</Link>
        <Link href={LEGAL_DOCS.privacidad.ruta} className={LINK}>Privacidad</Link>
        <Link href={LEGAL_DOCS.reembolsos.ruta} className={LINK}>Reembolsos</Link>
        <Link href={LEGAL_DOCS.cookies.ruta} className={LINK}>Cookies</Link>
        <Link href="/contacto" className={LINK}>Contacto</Link>
        <Link href="/consultar#privacidad" className={LINK}>Mis datos</Link>
        <CookieSettingsButton className={LINK} />
      </nav>
      <p>
        {settings.brand_name}
        {empresa && <> · {empresa}</>}
        {" "}· Solo mayores de 18 años. Juega con responsabilidad.
      </p>
      <p><Link href="/login?next=/admin" className={`${LINK} text-zinc-500`}>Acceso administrador</Link></p>
    </footer>
  );
}
