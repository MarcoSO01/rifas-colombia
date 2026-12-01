import Link from "next/link";
import { Dato, LegalPage, ResponsableBlock } from "@/components/legal/legal-page";
import { EMPRESA, LEGAL_DOCS } from "@/config/legal";

export const metadata = { title: "Términos y condiciones / Reglamento" };

export default function TerminosPage() {
  return (
    <LegalPage doc="terminos">
      <h2>1. Quién organiza las rifas</h2>
      <ResponsableBlock />
      <p>
        Las rifas son juegos de suerte y azar y solo pueden operar con autorización de la autoridad competente (Ley 643 de 2001,
        artículos 27 y 28). Autorización: <Dato v={EMPRESA.autorizacionRifas} />. Cada rifa indica en su página el premio, el valor
        de la boleta, la cantidad de números, la fecha del sorteo y la lotería con la que se juega.
      </p>

      <h2>2. Quién puede participar</h2>
      <ul>
        <li>Solo personas <b>mayores de 18 años</b>. Está prohibido vender juegos de suerte y azar a menores de edad (Ley 643 de 2001, artículo 4, literal b).</li>
        <li>No necesitas crear una cuenta: compras con tu nombre completo, número de identificación y celular. Debes dar datos reales y tuyos; el premio se entrega solo a quien demuestre ser el titular de esos datos.</li>
      </ul>

      <h2>3. Cómo se compra</h2>
      <ol>
        <li>Eliges uno o varios números disponibles y los apartas.</li>
        <li>Pagas por el medio que elijas (Nequi, Daviplata, Bre-B, Bancolombia o efectivo) y, si no es efectivo, subes el comprobante.</li>
        <li>El administrador verifica el pago. Mientras tanto los números quedan apartados a tu nombre, por el tiempo que indique la rifa al momento de comprar (o sin límite, si así se configuró).</li>
        <li>Si el pago no se confirma en ese tiempo o el comprobante no es válido, la reserva se libera y los números vuelven a estar disponibles.</li>
      </ol>
      <p>
        <b>Precio:</b> el valor total es el precio de la boleta multiplicado por la cantidad de números. No hay impuestos, comisiones
        ni cargos adicionales cobrados por nosotros. Tu banco o billetera puede cobrarte sus propias tarifas de transferencia.
      </p>
      <p>
        <b>Abonos:</b> si la rifa lo permite, puedes pagar una parte (desde el porcentaje mínimo que indica la rifa) y completar el
        saldo después. <Dato v="[COMPLETAR: define si un número con saldo pendiente participa en el sorteo y hasta cuándo se puede pagar el saldo]" />
      </p>

      <h2>4. El sorteo</h2>
      <ul>
        <li>Se realiza en la fecha indicada en la rifa, con el resultado oficial de la lotería que indica la rifa.</li>
        <li>Gana el número que coincida según la regla publicada en la rifa (por ejemplo, las dos últimas cifras del premio mayor).</li>
        <li>Si la lotería no juega en esa fecha: <Dato v="[COMPLETAR: qué pasa si la lotería se aplaza o no juega]" />.</li>
        <li>Si el número ganador no fue vendido: <Dato v="[COMPLETAR: se declara desierto, se acumula o se vuelve a sortear]" />.</li>
        <li>Publicamos el número ganador en la página de la rifa.</li>
      </ul>

      <h2>5. Entrega del premio</h2>
      <ul>
        <li>Te contactaremos al celular registrado. Para recibir el premio debes presentar el documento de identidad con el que compraste.</li>
        <li>Plazo y lugar de entrega: <Dato v="[COMPLETAR: plazo y lugar de entrega, y plazo máximo para reclamar el premio]" />.</li>
        <li>Los impuestos que la ley establezca sobre el premio (por ejemplo, ganancia ocasional) se aplicarán según la norma vigente <Dato v="[COMPLETAR: quién asume los impuestos y gastos de traspaso — revisar con contador]" />.</li>
        <li>El premio no se cambia por dinero salvo que la rifa lo indique.</li>
      </ul>

      <h2>6. Cancelaciones y reembolsos</h2>
      <p>Consulta la <Link href={LEGAL_DOCS.reembolsos.ruta}>política de reembolsos, retracto y reversión del pago</Link>.</p>

      <h2>7. Uso correcto de la página</h2>
      <ul>
        <li>No está permitido usar datos de otra persona, subir comprobantes falsos, apartar números sin intención de pagar de forma repetida ni intentar vulnerar la página.</li>
        <li>Podemos anular reservas fraudulentas y limitar los intentos de compra para proteger a los demás participantes.</li>
      </ul>

      <h2>8. Propiedad intelectual</h2>
      <p>
        La marca, el logo y los contenidos propios de {EMPRESA.nombreComercial} no pueden usarse sin autorización. Las imágenes de
        premios y los videos de terceros pertenecen a sus respectivos dueños.
      </p>

      <h2>9. Responsabilidad</h2>
      <p>
        Respondemos por la realización del sorteo y la entrega del premio en los términos de este reglamento y de la ley. No
        respondemos por fallas de los bancos, billeteras digitales, WhatsApp o de tu conexión a internet, ni por pagos hechos a
        cuentas diferentes a las publicadas en la página. Nada de lo aquí escrito limita los derechos que la Ley 1480 de 2011
        te reconoce como consumidor.
      </p>

      <h2>10. Datos personales</h2>
      <p>Tratamos tus datos según la <Link href={LEGAL_DOCS.privacidad.ruta}>política de tratamiento de datos personales</Link>.</p>

      <h2>11. Ley aplicable y reclamos</h2>
      <p>
        Este reglamento se rige por las leyes de Colombia. Puedes presentarnos peticiones, quejas o reclamos por los canales de{" "}
        <Link href="/contacto">contacto</Link>. Si no quedas satisfecho, puedes acudir a la Superintendencia de Industria y Comercio
        o a la autoridad que vigila la rifa.
      </p>
    </LegalPage>
  );
}
