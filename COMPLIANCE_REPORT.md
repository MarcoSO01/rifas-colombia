# Informe de cumplimiento — Iñistare Sorteos (fases 8 a 12)

**Fecha:** 30 de noviembre de 2026 · **Jurisdicción:** Colombia
**Alcance:** privacidad (Ley 1581 de 2012), protección al consumidor (Ley 1480 de 2011), juegos de suerte y azar (Ley 643 de 2001), accesibilidad (WCAG 2.2 AA) y licencias.

> ⚠️ Los documentos legales son **borradores pendientes de revisión por un abogado**. No soy abogado. Los datos de la empresa están como **[COMPLETAR]** en `src/config/legal.ts`.

**Usuarios de otros países:** la app no tiene analítica ni mide países, y todo está orientado a Colombia (celulares 3XXXXXXXXX, pesos, Nequi, Daviplata). Por eso no hay indicios de usuarios de la UE o de EE. UU. que obliguen a aplicar GDPR o CCPA. Si en el futuro vendes fuera de Colombia, hay que revisarlo.

---

## 1. Resumen en lenguaje sencillo

- **Privacidad:**
  - La casilla de autorización salía **premarcada** cuando alguien ya había comprado desde ese celular. Ahora hay **3 casillas obligatorias y separadas**: mayor de 18, reglamento y tratamiento de datos. Ninguna viene marcada, y se guarda qué versión de cada documento aceptó la persona y cuándo.
  - Los datos del comprador se guardaban en el celular **sin preguntar**. Ahora solo se guardan si marca la casilla opcional.
- **Página `/perfil` eliminada.** Era de la versión 1 y pedía fecha de nacimiento, cédula y celular a cualquiera que entrara con Google, sin usarlos para nada.
- **Centro de privacidad** (en «Consultar mis números»), sin crear cuenta:
  - descargar todos tus datos;
  - dejar de recibir recordatorios por WhatsApp;
  - pedir consulta, corrección, eliminación, revocatoria o poner un reclamo.

  El admin tiene una pestaña **Privacidad** con los plazos legales y un botón para **anonimizar** a un titular.
- **Cookies:**
  - No hay analítica, publicidad ni píxeles.
  - Los videos de YouTube, TikTok, Instagram, Facebook, Vimeo y Drive **ya no cargan antes de aceptar**.
  - El aviso tiene "Aceptar" y "Rechazar" iguales, permite configurar por categorías, recuerda la elección y se puede cambiar desde el pie de página.
- **Documentos legales:** privacidad, términos y reglamento, reembolsos y cookies, más una página de contacto. Todos tienen versión y fecha, y están enlazados desde el pie de página y el checkout.
- **Prácticas comerciales:** no encontré reseñas, testimonios, contadores ni sellos falsos. Reescribí 3 frases que prometían algo que no siempre se cumple o no se podía comprobar.
  - **Precio:** el total mostrado sale de una sola fórmula (precio × cantidad), sin cargos ocultos. Hay pruebas que lo comprueban y el servidor avisa si la base de datos cobrara algo distinto.
- **Accesibilidad:** el inicio pasó de 94 a 100 y la página de la rifa de 87 a 100 en Lighthouse (axe). Además:
  - foco visible en todos los controles;
  - enlace "saltar al contenido";
  - botones de 24 px o más;
  - el foco vuelve al botón correcto al cerrar el formulario.
- **Licencias:** varias imágenes subidas son de **origen desconocido o plantillas de stock**. Ver CREDITS.md.

---

## 2. Mapa de datos personales

| Dato | Dónde se recoge | Para qué | Dónde se guarda | Cuánto tiempo | Con quién se comparte |
|---|---|---|---|---|---|
| Nombre, cédula y celular del comprador | Checkout (`checkout-dialog.tsx` → `/api/orders`) | Identificar al dueño de los números, verificar el pago, enviar confirmación y avisos de esa rifa, entregar el premio | Supabase, `transactions` | Durante la rifa + 24 meses (propuesta; pendiente de abogado y contador). Luego se anonimiza | Supabase y Vercel (encargados); WhatsApp/Meta (celular y texto) |
| Números, valor, método, plan, abonos, fecha y código | Generado al comprar y por el admin | Control de la rifa y los pagos | `transactions`, `transaction_payments`, `tickets` | Igual que el anterior | Supabase |
| Comprobante de pago (imagen o PDF) | Checkout | Verificar el pago | Supabase Storage, bucket **privado** `receipts` | 90 días después del sorteo: botón **Borrar comprobantes viejos** en Admin → Privacidad | Supabase |
| Consentimientos (hash cédula+celular, finalidad, versión y fecha) | Checkout y centro de privacidad | Probar la autorización (Ley 1581, art. 9) | `consent_records` (migración 007) | Mientras existan los datos | Supabase |
| Solicitudes del titular | Centro de privacidad | Atender derechos (arts. 14 y 15) | `data_requests` | Propuesta: 24 meses después de atendidas | Supabase; aviso al WhatsApp del dueño |
| Bajas de recordatorios (celular) | Centro de privacidad | Respetar que no quiere recordatorios | `whatsapp_optouts` | Hasta que vuelva a activarlos | Supabase |
| Mensajes de WhatsApp (celular y texto) | Generados por el sistema | Enviar confirmación y recordatorios | `whatsapp_outbox`, `notifications` | **90 días** (limpieza automática, migración 007) | WhatsApp/Meta (bot o API oficial) |
| IP (en claro) | Automático | Registro de seguridad | `security_events` (migración 006) | **90 días** (limpieza automática) | Supabase |
| IP con hash y sal | Automático | Límite de intentos | `rate_limits` | **24 horas** (se borra en cada uso) | Supabase |
| Admin: correo, nombre y foto de Google | Login con Google | Acceso al panel | Supabase Auth + `users` | Mientras tenga acceso | Google (proveedor de identidad) |
| ~~Fecha de nacimiento, cédula y celular en `users`~~ | ~~Página `/perfil` (v1)~~ | Ninguna: **eliminada** | `users` (columnas viejas) | **Bórralos con el bloque 7 opcional de la migración 007** | — |
| En el celular del visitante: elección de cookies, IDs de compra, selección y datos del comprador (solo si lo pide) | Navegador | Funcionamiento | `localStorage` / `sessionStorage` | Ver la política de cookies | Nadie |

### SDKs y servicios de terceros (verificado en las peticiones de red reales)

Prueba: build de producción en local, navegador limpio, página de la rifa, **antes de aceptar cookies**. Dominios contactados: solo `localhost:3100` y `nvzfuoqqhflcgpccvpql.supabase.co`. No hubo cookies, iframes ni la miniatura de YouTube.

| Servicio | Qué recibe | Dominio | ¿Antes del consentimiento? |
|---|---|---|---|
| Supabase (BD, Storage, Realtime) | Todo lo del mapa | `*.supabase.co` | Sí: es **esencial** |
| Vercel (hosting) | IP y páginas visitadas | dominio del sitio | Sí: es **esencial** |
| Google Fonts | Nada del visitante: las fuentes se sirven desde el propio sitio con `next/font`; el servidor las descarga solo para las imágenes de redes | — | No aplica |
| YouTube (`youtube-nocookie.com`, `i.ytimg.com`) | IP y cookies propias | Google | **No**: solo con permiso |
| TikTok, Instagram, Facebook, Vimeo y Google Drive (reproductores) | IP y cookies propias | sus dominios | **No**: solo con permiso |
| WhatsApp / Meta | Celular y texto del mensaje | (desde el bot o la API) | No aplica (servidor) |
| Google OAuth | Datos del admin | `accounts.google.com` | Solo cuando el admin inicia sesión |
| Analítica, píxeles, chat, mapas, anuncios | **No hay ninguno** | — | — |

---

## 3. Hallazgos

| # | Hallazgo | Severidad | Archivo / línea | Qué hice | Estado |
|---|---|---|---|---|---|
| C1 | Casilla de autorización **premarcada** al reabrir el checkout | Alta | `src/components/checkout/checkout-dialog.tsx` (antes `setConsent(true)` al cargar datos guardados) | Ninguna casilla se marca sola | Arreglado y probado (navegador: las 4 en `false`) |
| C2 | Un solo consentimiento mezclaba edad, datos y mensajes; sin registro de versión | Alta | checkout + `/api/orders` | 3 casillas obligatorias separadas + 1 opcional; el servidor exige cada una (`ADULT_REQUIRED` / `CONSENT_REQUIRED`) y guarda finalidad, versión y fecha en `consent_records` | Arreglado y probado (tests). El registro queda activo **al ejecutar la migración 007** |
| C3 | Nombre, cédula y celular guardados en `localStorage` **sin pedir permiso** | Media | checkout | Solo con la casilla opcional «recordar mis datos»; si no la marca, se borran | Arreglado |
| C4 | `/perfil` (v1) pedía fecha de nacimiento, cédula y celular sin finalidad actual | Media | `src/app/perfil`, `src/components/profile/*` | Eliminados; columnas viejas: bloque opcional comentado en la migración 007 | Arreglado y probado (`/perfil` → 404). **Borrar las columnas requiere tu decisión** |
| C5 | No había forma de ejercer los derechos (consultar, descargar, corregir, eliminar, revocar) | Alta | — | Centro de privacidad (`/consultar#privacidad`, `/api/privacy`), Admin → Privacidad con plazos de 10/15 días hábiles, anonimización (`admin_anonymize_buyer`) | Código probado (validación, 404 a no compradores, 401 admin). **Requiere migración 007** |
| C6 | Videos de terceros: la miniatura de YouTube se cargaba sin permiso y no había aviso de cookies | Media | `youtube-embed.tsx`, `media-view.tsx` | Aviso de cookies con categorías; nada de terceros hasta aceptar o tocar «Ver solo este»; los PDF de otros sitios ya no se incrustan | Arreglado y probado en el navegador |
| C7 | Recordatorios sin forma de darse de baja ni identificación del remitente | Media | `src/lib/messages.ts`, `/api/admin/reminders` | Pie en cada mensaje (marca + enlace de baja o a la política); la lista de bajas se respeta antes de cada envío | Arreglado. La app no envía **correos**, así que no aplica List-Unsubscribe |
| C8 | Sin política de privacidad, términos, reembolsos ni cookies; sin datos de la empresa | Alta | — | 4 documentos + `/contacto`, con versión y fecha, enlazados en el pie, el checkout y el login | Arreglado (borradores). **[COMPLETAR] y revisión de abogado** |
| C9 | No se informaba la autorización de la rifa (Ley 643, art. 28) | Alta | — | Campo `autorizacionRifas` en `src/config/legal.ts`, mostrado en términos | **Requiere acción tuya** |
| C10 | Menores: solo un texto en el pie | Media | — | Casilla obligatoria "mayor de 18" con la norma (Ley 643, art. 4 lit. b), validada en el servidor y explicada en términos y privacidad | Arreglado y probado |
| C11 | Afirmaciones no comprobables o promesas que no siempre se cumplen | Baja | Sección 4 | Reescritas | Arreglado |
| C12 | El total se calculaba en 3 lugares distintos | Baja | checkout, barra de compra, BD | Fórmula única `src/lib/pricing.ts`; el servidor compara con lo cobrado por la BD; 5 pruebas | Arreglado y probado |
| C13 | Accesibilidad: contraste 3,36:1 en pestañas y en el número seleccionado; títulos fuera de orden; elementos enfocables ocultos en el carrusel; botón sin nombre; puntos del carrusel de 8 px; sin "saltar al contenido"; foco que no volvía al cerrar | Media | varios (sección 5) | Corregidos | Arreglado y probado |
| C14 | Imágenes de origen desconocido o plantilla de stock | Media | contenido subido | Inventario en CREDITS.md | **Requiere acción tuya** |
| C15 | No hay botón "eliminar mi cuenta" porque los compradores no tienen cuenta; los admins sí | Baja | — | El titular comprador usa el centro de privacidad; para borrar un admin: Supabase → Authentication → Users → Delete | Documentado |

---

## 4. Contenido eliminado o reescrito

| Dónde | Antes | Después | Por qué |
|---|---|---|---|
| Inicio, etiqueta del hero | "Sorteos con la lotería oficial" | "Se juega con los resultados de la lotería indicada en cada rifa" | "Oficial" sugiere un aval que no se puede demostrar; cada rifa usa una lotería distinta |
| Inicio, subtítulo | "Aparta tus puestos **en segundos**…" | "…**en pocos pasos**…" | Cifra de tiempo no comprobable |
| Checkout, pantalla final (modo bot) | "En unos minutos te llega la confirmación por WhatsApp." | "Te enviaremos la confirmación por WhatsApp. Si no te llega, consulta tus números en «Consultar mis números»." | Si el PC del bot está apagado, el mensaje puede tardar horas o descartarse a las 48 h |
| Checkout, casilla única | "Soy mayor de 18 años y autorizo el tratamiento…" (premarcada si ya habías comprado) | 3 casillas obligatorias separadas + 1 opcional, ninguna marcada | Consentimiento libre, previo y por finalidad |
| Pie de página | "Datos tratados conforme a la Ley 1581 de 2012." | Enlaces a los documentos y "Solo mayores de 18 años. Juega con responsabilidad." | La afirmación de cumplimiento ahora está respaldada por la política |
| `/perfil` | Formulario con fecha de nacimiento, cédula y celular | Eliminado | Datos sin finalidad |

**Se conservó** el título "¡Tu suerte tiene número y grandes premios te esperan!": es un eslogan subjetivo que tú pediste, no una cifra ni una garantía. **No se encontraron** reseñas, testimonios, calificaciones, contadores ("+10.000 clientes"), logos de "visto en", sellos ni certificaciones.

**Patrones oscuros revisados:**
- El temporizador de reserva es real y lo controla el servidor; no se reinicia.
- La app no muestra "quedan X".
- No agrega productos solos ni tiene suscripciones.
- Cancelar una reserva es tan fácil como no pagar.

Ninguno requirió cambios.

---

## 5. Accesibilidad (Lighthouse 12 / axe-core, móvil)

| Página | Antes | Después | Qué faltaba |
|---|---|---|---|
| `/` (inicio) | 94 | **100** | Contraste de la pestaña activa (3,36:1 → 5,0:1); h1 → h3 sin h2 |
| `/rifas/rifa-dicembrina` | 87 | **100** | Botones enfocables dentro de diapositivas ocultas (`aria-hidden` → `inert`); botón "Al azar" sin nombre en celular; puntos del carrusel de 8 px (→ 24 px) |
| `/consultar` | 100 | **100** | — |
| `/login` | 100 | **100** | — |
| `/legal/privacidad` | no existía | **100** | — |
| `/legal/terminos` | no existía | **100** | — |

**Otros arreglos verificados a mano con teclado en el navegador:**
- `Tab` lleva primero a "Saltar al contenido" y `Enter` pasa el foco a `#contenido`.
- El formulario de compra atrapa el foco y `Escape` lo cierra; ahora el foco **vuelve a "Apartar"** (antes se perdía).
- Foco visible (anillo blanco) en números, pestañas, tarjetas, carrusel y reproductores.
- La barra de compra oculta ya no recibe foco (`inert`).
- Las pestañas usan `role="tab"` y `aria-selected`.
- Los íconos decorativos tienen `aria-hidden`.
- El navegador del admin tiene `aria-label` en celular.
- El texto alternativo de la tarjeta dice "Premio: …".

**Paleta:** no cambié los colores de la marca. Solo usé tonos **ya existentes y más oscuros** de la misma paleta (`brand-600` #e10600 en lugar de `brand-400`/`500`) donde hay texto blanco encima.

**Test automático:** `npm run test:a11y` (con la app en `localhost:3100`) falla si alguna página baja de 95.

**Pendiente:**
- No probé con un lector de pantalla real (NVDA o TalkBack).
- El panel de administración no se midió porque requiere iniciar sesión con Google.
- Lighthouse cubre una parte de WCAG 2.2; recomiendo una revisión manual completa antes de publicitar la página.

---

## 6. Licencias

Ver **CREDITS.md**. Requieren acción:

1. La imagen principal de la rifa (`images.jpg`) es de **origen desconocido**.
2. El banner "DRIVE LUXURY BIKE" es una **plantilla de stock**: hay que verificar su licencia.
3. La foto "Moto 0Km!" es de origen desconocido.
4. El video de TikTok es de otro usuario.
5. Hay que confirmar la autoría del logo.

**Recomendación:** fotos propias del premio real. Además evita mostrar una moto distinta a la que se rifa.

---

## 7. Lo que tienes que hacer tú

1. **Completar `src/config/legal.ts`:** razón social, NIT, dirección, ciudad, correo, teléfono y **número de autorización de la rifa** (Coljuegos o la alcaldía o gobernación, según la Ley 643, art. 28). Puedes mandármelos y lo hago yo.
2. **Completar los [COMPLETAR] del reglamento:**
   - si un número con saldo pendiente participa;
   - qué pasa si la lotería no juega o el número ganador no se vendió;
   - plazo y lugar de entrega del premio;
   - quién paga impuestos y traspaso.
3. **Revisión de un abogado** de los 4 documentos, en especial:
   - si la excepción de retracto ("apuestas y loterías") aplica a rifas;
   - los plazos de conservación (24 meses);
   - las transmisiones internacionales a Supabase y Vercel.
4. **Ejecutar en Supabase:** `006_seguridad.sql` y `007_privacidad.sql`. Si quieres borrar los datos viejos de `/perfil`, quita los `--` del bloque 7 de la 007 (irreversible).
5. **Registro Nacional de Bases de Datos (SIC):** consulta con tu abogado o contador si estás obligado a registrar tus bases de datos.
6. **Reemplazar o verificar las imágenes** marcadas en CREDITS.md y confirmar la autoría del logo.
7. **Una vez al mes:** Admin → Privacidad → «Borrar comprobantes viejos», y revisa las solicitudes pendientes, que tienen plazo legal.
8. **Si cambias un texto legal:** sube su `version` y `actualizado` en `src/config/legal.ts`.

**Normas citadas y verificadas para este informe:**
- Ley 1581 de 2012: arts. 8, 9, 14 y 15.
- Decreto 1377 de 2013, compilado en el Decreto 1074 de 2015.
- Ley 643 de 2001: art. 4 lit. b, y arts. 27 y 28; las referencias a ETESA se entienden hechas a Coljuegos.
- Ley 1480 de 2011: art. 47, modificado por la Ley 2439 de 2024 (devolución en 15 días calendario; Sentencia C-192 de 2026), y art. 51.
- Decreto 587 de 2016.
