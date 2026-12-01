import Link from "next/link";
import { Dato, LegalPage } from "@/components/legal/legal-page";
import { EMPRESA } from "@/config/legal";

export const metadata = { title: "Política de reembolsos, retracto y reversión del pago" };

export default function ReembolsosPage() {
  return (
    <LegalPage doc="reembolsos">
      <h2>1. Antes de pagar: cancelar no cuesta nada</h2>
      <p>
        Apartar números no te obliga a pagar. Si no pagas dentro del tiempo de la reserva, los números se liberan solos y no se te
        cobra nada. También puedes pedirnos que liberemos tu reserva escribiéndonos por los canales de{" "}
        <Link href="/contacto">contacto</Link>.
      </p>

      <h2>2. Cuándo te devolvemos el dinero</h2>
      <ul>
        <li>Si la rifa se cancela, no obtiene la autorización necesaria o no se realiza en la fecha anunciada sin una nueva fecha aceptada por ti.</li>
        <li>Si pagaste dos veces o más de lo debido.</li>
        <li>Si tu pago llegó, pero tus números ya estaban asignados a otra persona y no aceptas otros números.</li>
        <li>Si rechazamos tu compra por error, o la anulamos (por ejemplo, porque el comprador es menor de edad), habiendo recibido el dinero.</li>
      </ul>
      <p>
        La devolución se hace por el medio de pago que prefieras, en máximo <b>15 días calendario</b> desde que la solicitas y se
        verifica el pago, sin descuentos ni retenciones de nuestra parte (Ley 1480 de 2011, artículo 47, modificado por la Ley 2439
        de 2024).
      </p>

      <h2>3. Derecho de retracto</h2>
      <p>
        En las ventas a distancia, la Ley 1480 de 2011 (artículo 47) permite retractarse dentro de los 5 días hábiles siguientes a
        la compra, pero exceptúa, entre otros, los servicios de apuestas y loterías. Por tratarse de un juego de suerte y azar,
        entendemos que la compra de boletas de rifa queda cubierta por esa excepción una vez confirmado el pago{" "}
        <Dato v="[COMPLETAR: confirmar con abogado si la excepción aplica a rifas; si no aplica, ofrecer retracto de 5 días hábiles hasta antes del sorteo]" />.
        En todo caso, si quieres retirarte <b>antes del sorteo</b>, escríbenos y lo revisaremos.
      </p>

      <h2>4. Reversión del pago</h2>
      <p>
        Si pagaste con un instrumento de pago electrónico (tarjeta, PSE, billetera o transferencia electrónica) y fuiste víctima de
        fraude, la operación no fue solicitada por ti, o no recibiste lo que compraste, puedes pedir la reversión del pago (Ley 1480 de
        2011, artículo 51, y Decreto 587 de 2016):
      </p>
      <ol>
        <li>Escríbenos dentro de los <b>5 días hábiles</b> siguientes a la fecha en que conociste el problema, indicando el código de tu compra, tu cédula y el motivo.</li>
        <li>Dentro del mismo plazo, avisa también a la entidad que emitió tu medio de pago (tu banco o billetera).</li>
      </ol>
      <p>No aplica a pagos en efectivo.</p>

      <h2>5. Cómo pedir un reembolso</h2>
      <ul>
        <li>WhatsApp o correo de <Link href="/contacto">contacto</Link>: <Dato v={EMPRESA.correo} /> · <Dato v={EMPRESA.telefono} />.</li>
        <li>Incluye: código de la compra, nombre, cédula, celular, comprobante y el medio por el que quieres recibir el dinero.</li>
        <li>Te responderemos en máximo 15 días hábiles. Si no quedas satisfecho, puedes acudir a la Superintendencia de Industria y Comercio.</li>
      </ul>
    </LegalPage>
  );
}
