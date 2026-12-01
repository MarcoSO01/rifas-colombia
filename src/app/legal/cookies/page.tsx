import { LegalPage } from "@/components/legal/legal-page";
import { CookieSettingsButton } from "@/components/privacy/consent";

export const metadata = { title: "Política de cookies" };

export default function CookiesPage() {
  return (
    <LegalPage doc="cookies">
      <p>
        Esta página usa muy poco almacenamiento en tu navegador, y solo para funcionar. <b>No usamos cookies de publicidad, de
        analítica ni píxeles de seguimiento.</b> Esta tabla lista todo lo que encontramos al revisar la página:
      </p>

      <h2>1. Necesarias (siempre activas)</h2>
      <table>
        <thead>
          <tr><th>Nombre</th><th>Tipo</th><th>Proveedor</th><th>Para qué</th><th>Duración</th></tr>
        </thead>
        <tbody>
          <tr><td><code>inistare:consent</code></td><td>Almacenamiento local</td><td>Iñistare Sorteos</td><td>Recordar tu elección sobre cookies.</td><td>Hasta que la borres o cambie esta política.</td></tr>
          <tr><td><code>rifa:myTx</code></td><td>Almacenamiento local</td><td>Iñistare Sorteos</td><td>Marcar con una estrella los números que apartaste desde este celular (guarda solo códigos internos de compra).</td><td>Hasta que la borres.</td></tr>
          <tr><td><code>rifa:sel:…</code></td><td>Almacenamiento de sesión</td><td>Iñistare Sorteos</td><td>No perder los números elegidos si recargas la página.</td><td>Hasta cerrar la pestaña.</td></tr>
          <tr><td><code>rifa:buyer</code></td><td>Almacenamiento local</td><td>Iñistare Sorteos</td><td>Solo si marcas «recordar mis datos»: tu nombre, cédula y celular para la próxima compra.</td><td>Hasta que compres sin marcar la opción o borres los datos del navegador.</td></tr>
          <tr><td><code>sb-…-auth-token</code></td><td>Cookie</td><td>Supabase</td><td>Mantener la sesión del administrador (solo si inicias sesión en el panel).</td><td>Hasta cerrar sesión (máximo 400 días).</td></tr>
        </tbody>
      </table>

      <h2>2. Videos y contenido de terceros (solo si los aceptas)</h2>
      <p>
        Algunas rifas muestran videos de <b>YouTube</b>, <b>TikTok</b>, <b>Instagram</b>, <b>Facebook</b>, <b>Vimeo</b> o{" "}
        <b>Google Drive</b>. Esos servicios pueden poner sus propias cookies y recibir tu dirección IP. No los cargamos hasta que
        aceptes en el aviso de cookies o toques «Ver solo este» en el video. Las cookies que pongan, su finalidad y su duración las
        define cada proveedor en su propia política.
      </p>

      <h2>3. Cómo cambiar tu elección</h2>
      <p>
        Puedes cambiarla cuando quieras con este botón o con el enlace «Preferencias de cookies» del pie de página:{" "}
        <CookieSettingsButton className="rounded-lg border border-white/20 px-3 py-1 font-semibold hover:bg-white/10" />
      </p>
      <p>También puedes borrar el almacenamiento desde la configuración de tu navegador.</p>
    </LegalPage>
  );
}
