import Link from "next/link";
import { LegalPage, ResponsableBlock } from "@/components/legal/legal-page";
import { LEGAL_DOCS, RETENCION } from "@/config/legal";

export const metadata = { title: "Política de tratamiento de datos personales" };

export default function PrivacidadPage() {
  return (
    <LegalPage doc="privacidad">
      <p>
        Esta política explica qué datos personales recoge <b>Iñistare Sorteos</b> cuando compras números de una rifa, para qué los usa, con quién los comparte, cuánto tiempo los
        guarda y cómo puedes ejercer tus derechos. Se expide en cumplimiento de la Ley 1581 de 2012 y del Decreto 1377 de 2013
        (compilado en el Decreto 1074 de 2015).
      </p>

      <h2>1. Responsable del tratamiento</h2>
      <ResponsableBlock />

      <h2>2. Qué datos recogemos y para qué</h2>
      <p>No necesitas crear una cuenta para participar. Solo recogemos lo indispensable:</p>
      <table>
        <thead>
          <tr><th>Dato</th><th>Dónde se recoge</th><th>Para qué</th><th>Cuánto tiempo</th></tr>
        </thead>
        <tbody>
          <tr>
            <td>Nombre completo, número de identificación y celular (WhatsApp)</td>
            <td>Formulario de compra</td>
            <td>Identificarte como dueño de los números, verificar tu pago, enviarte por WhatsApp la confirmación y los avisos de esa rifa, y entregarte el premio si ganas.</td>
            <td>Durante la rifa y hasta {RETENCION.comprasMesesTrasSorteo} meses después del sorteo, para atender reclamos y obligaciones legales [plazo pendiente de revisión por abogado/contador]. Luego se anonimizan.</td>
          </tr>
          <tr>
            <td>Números comprados, valor, forma de pago, abonos, fecha y código de la compra</td>
            <td>Se generan al comprar</td>
            <td>Llevar el control de la rifa, de los pagos y de los saldos.</td>
            <td>Igual que el anterior.</td>
          </tr>
          <tr>
            <td>Foto o PDF del comprobante de pago (puede mostrar tu nombre, banco y parte de tu cuenta)</td>
            <td>Formulario de compra</td>
            <td>Verificar que el pago se hizo.</td>
            <td>Hasta {RETENCION.comprobantesDiasTrasSorteo} días después del sorteo; luego se borra.</td>
          </tr>
          <tr>
            <td>Registro de tus autorizaciones (qué aceptaste, versión del documento y fecha)</td>
            <td>Al comprar o al usar el centro de privacidad</td>
            <td>Poder demostrar que nos diste tu autorización, como exige la ley.</td>
            <td>Mientras se conserven tus datos.</td>
          </tr>
          <tr>
            <td>Mensajes de WhatsApp enviados (tu celular y el texto)</td>
            <td>Los genera el sistema</td>
            <td>Enviarte la confirmación y los recordatorios, y evitar mensajes repetidos.</td>
            <td>{RETENCION.mensajesWhatsAppDias} días.</td>
          </tr>
          <tr>
            <td>Dirección IP</td>
            <td>Automáticamente al usar la página</td>
            <td>Seguridad: frenar abusos (límite de intentos) y registrar actividad sospechosa.</td>
            <td>En el límite de intentos se guarda cifrada (hash) por {RETENCION.limitesPeticionesHoras} horas; en el registro de seguridad, {RETENCION.eventosSeguridadDias} días.</td>
          </tr>
          <tr>
            <td>Solicitudes que nos envíes (cédula, celular y tu mensaje)</td>
            <td>Centro de privacidad</td>
            <td>Atender tus consultas y reclamos.</td>
            <td>Mientras se atienden y hasta 24 meses después, como prueba de la respuesta [pendiente de revisión por abogado].</td>
          </tr>
          <tr>
            <td>Administradores: correo, nombre y foto de su cuenta de Google</td>
            <td>Inicio de sesión del panel</td>
            <td>Dar acceso al panel solo a personas autorizadas.</td>
            <td>Mientras tengan acceso.</td>
          </tr>
        </tbody>
      </table>
      <p>
        <b>No recogemos datos sensibles</b>, no hacemos perfiles, no usamos tus datos para publicidad y no los vendemos.
        No enviamos mensajes promocionales: solo mensajes sobre las rifas en las que participas.
      </p>

      <h2>3. Menores de edad</h2>
      <p>
        La venta de juegos de suerte y azar a menores de edad está prohibida (Ley 643 de 2001, artículo 4, literal b). Por eso
        solo pueden comprar mayores de 18 años y no recogemos a sabiendas datos de menores. Si detectamos una compra de un menor,
        la anularemos, devolveremos el dinero a su representante y borraremos sus datos.
      </p>

      <h2>4. Con quién compartimos tus datos</h2>
      <p>Solo con proveedores que nos prestan el servicio técnico (encargados del tratamiento), y únicamente lo necesario:</p>
      <ul>
        <li><b>Supabase</b>: base de datos y almacenamiento de comprobantes (todos los datos de la tabla anterior).</li>
        <li><b>Vercel</b>: alojamiento de la página (recibe tu IP y las páginas que visitas, como cualquier servidor web).</li>
        <li><b>WhatsApp (Meta)</b>: entrega de los mensajes a tu celular (tu número y el texto del mensaje).</li>
        <li><b>Google</b>: solo para el inicio de sesión de los administradores.</li>
        <li>
          <b>YouTube, TikTok, Instagram, Facebook, Vimeo y Google Drive</b>: solo si aceptas ver sus videos (ver la{" "}
          <Link href={LEGAL_DOCS.cookies.ruta}>política de cookies</Link>).
        </li>
        <li>Autoridades (por ejemplo, la entidad que autoriza la rifa) cuando la ley lo exija.</li>
      </ul>
      <p>
        Algunos de estos proveedores guardan la información en servidores fuera de Colombia. Esas transmisiones se hacen bajo las
        condiciones que establecen la Ley 1581 de 2012 y sus decretos reglamentarios [pendiente de revisión por abogado: contratos
        de transmisión y países de destino].
      </p>

      <h2>5. Tus derechos</h2>
      <p>Como titular de los datos puedes, de forma gratuita (Ley 1581 de 2012, artículo 8):</p>
      <ul>
        <li>Conocer, actualizar y rectificar tus datos.</li>
        <li>Pedir prueba de la autorización que nos diste.</li>
        <li>Saber cómo hemos usado tus datos.</li>
        <li>Revocar la autorización y pedir que se eliminen tus datos, cuando no exista un deber legal o contractual de conservarlos.</li>
        <li>Presentar quejas ante la Superintendencia de Industria y Comercio (SIC), después de haber acudido a nosotros.</li>
      </ul>

      <h2>6. Cómo ejercer tus derechos</h2>
      <ol>
        <li>
          En el <Link href="/consultar#privacidad">centro de privacidad</Link> (sin crear cuenta, con tu cédula y el celular que usaste
          al comprar) puedes: descargar todos tus datos, dejar de recibir recordatorios por WhatsApp y enviarnos una solicitud de
          consulta, corrección, eliminación, revocatoria o un reclamo.
        </li>
        <li>También puedes escribirnos a los canales de la sección 1 o de la página de <Link href="/contacto">contacto</Link>.</li>
      </ol>
      <p>
        Plazos legales: las <b>consultas</b> se responden en máximo 10 días hábiles, prorrogables 5 días hábiles más (artículo 14).
        Los <b>reclamos</b> (corrección, eliminación, revocatoria o incumplimiento) se responden en máximo 15 días hábiles,
        prorrogables 8 días hábiles más (artículo 15). Si tu reclamo está incompleto, te pediremos completarlo dentro de los 5 días
        siguientes a recibirlo.
      </p>
      <p>
        <b>Eliminación:</b> anonimizamos tus compras ya cerradas y borramos tus comprobantes. Si tienes números en una rifa que todavía
        no se ha jugado, no podemos borrarlos sin cancelar tu participación; te explicaremos las opciones. Podemos conservar lo que
        la ley nos obligue a guardar.
      </p>

      <h2>7. Seguridad</h2>
      <p>
        Los comprobantes se guardan en un almacenamiento privado al que solo accede el administrador. La base de datos tiene reglas de
        acceso por fila, la conexión es cifrada (HTTPS) y registramos los intentos de acceso no autorizado.
      </p>

      <h2>8. Cambios a esta política</h2>
      <p>
        Si cambiamos esta política, publicaremos la nueva versión con su fecha. Si el cambio afecta la finalidad del tratamiento, te
        pediremos de nuevo tu autorización en tu próxima compra.
      </p>
    </LegalPage>
  );
}
