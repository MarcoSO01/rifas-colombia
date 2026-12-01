import Link from "next/link";
import { Mail, MapPin, MessageCircle, ShieldCheck } from "lucide-react";
import { getSiteSettings } from "@/lib/settings";
import { whatsappLink } from "@/lib/utils";
import { EMPRESA } from "@/config/legal";
import { Dato, ResponsableBlock } from "@/components/legal/legal-page";

export const metadata = { title: "Contacto" };

export default async function ContactoPage() {
  const settings = await getSiteSettings();
  return (
    <div className="container max-w-3xl space-y-6 py-8">
      <h1 className="font-display text-3xl font-black">Contacto</h1>
      <section aria-labelledby="empresa" className="glass space-y-3 rounded-3xl p-6">
        <h2 id="empresa" className="font-display text-xl font-bold">Datos del responsable</h2>
        <ResponsableBlock />
      </section>
      <section aria-labelledby="canales" className="glass space-y-3 rounded-3xl p-6">
        <h2 id="canales" className="font-display text-xl font-bold">Canales de atención</h2>
        <ul className="space-y-2 text-sm">
          {settings.owner_whatsapp && (
            <li className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-emerald-400" aria-hidden />
              <a className="underline underline-offset-2" href={whatsappLink(settings.owner_whatsapp, "Hola, tengo una consulta")} target="_blank" rel="noopener noreferrer">
                WhatsApp {settings.owner_whatsapp}
              </a>
            </li>
          )}
          <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-brand-400" aria-hidden /> <Dato v={EMPRESA.correo} /></li>
          <li className="flex items-center gap-2"><MapPin className="h-4 w-4 text-brand-400" aria-hidden /> <Dato v={EMPRESA.direccion} />, <Dato v={EMPRESA.ciudad} /></li>
        </ul>
        <p className="text-sm text-zinc-300">
          Peticiones, quejas y reclamos: respondemos en máximo 15 días hábiles. Si no quedas satisfecho, puedes acudir a la
          Superintendencia de Industria y Comercio.
        </p>
      </section>
      <section aria-labelledby="datos" className="glass space-y-2 rounded-3xl p-6">
        <h2 id="datos" className="flex items-center gap-2 font-display text-xl font-bold"><ShieldCheck className="h-5 w-5 text-emerald-400" aria-hidden /> Tus datos personales</h2>
        <p className="text-sm text-zinc-300">
          Descarga tus datos, deja de recibir recordatorios o pide corregirlos o eliminarlos en el{" "}
          <Link href="/consultar#privacidad" className="underline underline-offset-2">centro de privacidad</Link>.
        </p>
      </section>
    </div>
  );
}
