import type { Metadata, Viewport } from "next";
import { Exo_2, Inter } from "next/font/google";
import { Toaster } from "sonner";
import { Navbar } from "@/components/layout/navbar";
import { getSiteSettings } from "@/lib/settings";
import { WhatsAppFloat } from "@/components/social/social-links";
import { SiteFooter } from "@/components/layout/site-footer";
import { ConsentProvider } from "@/components/privacy/consent";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans" });
const display = Exo_2({ subsets: ["latin"], variable: "--font-display", weight: ["600", "700", "800", "900"] });

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSiteSettings();
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    title: { default: `${s.brand_name} · Rifas y sorteos`, template: `%s · ${s.brand_name}` },
    description: s.tagline ?? "Elige tus números de la suerte, paga con Nequi, Daviplata, Bre-B o efectivo y participa.",
  };
}

export const viewport: Viewport = { themeColor: "#000000", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSiteSettings();
  return (
    // suppressHydrationWarning: extensiones del navegador (traductor, gestores de contraseñas) agregan atributos
    <html lang="es-CO" className={`dark ${sans.variable} ${display.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh font-sans" suppressHydrationWarning>
        <a
          href="#contenido"
          className="sr-only z-[100] rounded-xl bg-white px-4 py-2 font-semibold text-black focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
        >
          Saltar al contenido
        </a>
        <ConsentProvider>
          <Navbar />
          <main id="contenido" tabIndex={-1} className="pb-28 focus:outline-none">{children}</main>
          <SiteFooter settings={settings} />
          <WhatsAppFloat phone={settings.owner_whatsapp} />
          <Toaster theme="dark" position="top-center" richColors closeButton />
        </ConsentProvider>
      </body>
    </html>
  );
}
