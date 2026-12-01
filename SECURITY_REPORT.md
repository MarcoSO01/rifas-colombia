# Informe de seguridad — Iñistare Sorteos

**Fecha:** 30 de noviembre de 2026 (actualizado el mismo día con las fases 8 a 12; ver también `COMPLIANCE_REPORT.md`)  
**Alcance:** repositorio `rifas-colombia` (web Next.js + Supabase + bot de WhatsApp), commit base `3d953dd`  
**Método:** lectura del código, escaneo del historial de git, `npm audit` y 26 pruebas automáticas (`npm run test:security`) contra la app corriendo en local (`next start`, puerto 3100). No se hicieron pruebas contra la página publicada en Vercel.

---

## 1. Resumen en lenguaje sencillo

La app ya partía de una base razonable:

- El precio lo calcula la base de datos.
- Todas las tablas tienen RLS.
- Las acciones de administrador se verifican en el servidor.
- La clave secreta nunca llega al navegador.
- En git nunca se subió una clave.

Aun así encontré **varias puertas entreabiertas** y las cerré:

1. **Otros sitios podían enviar peticiones a nombre de la página (CSRF).** La consulta de boletas respondía 200 a una petición hecha desde un sitio ajeno. Ahora se rechaza con 403.
2. **Redirección abierta.** Un enlace como `/login?next=//sitio-falso.com` podía mandar a un usuario con sesión iniciada a otro sitio, útil para engaños tipo phishing. Ahora solo se aceptan rutas internas.
3. **Comprobantes falsos.** Un archivo de texto con nombre `.png` se aceptaba y **alcanzaba a subirse** al almacenamiento. Ahora el tipo se decide por el contenido real del archivo y solo se sube si la rifa existe.
4. **Validación débil en compras.** No había tope de números ni de largo del nombre. Ahora hay un esquema de validación en el servidor.
5. **Faltaban las cabeceras de seguridad del navegador** (CSP, HSTS, anti-iframe, etc.). Ya están puestas.
6. **La consulta de boletas solo se limitaba por IP.** Ahora también se limita por cédula, para frenar a quien pruebe muchos celulares desde varias IP.
7. **No había registro de actividad sospechosa.** Ahora existe, con una pestaña **Admin → Seguridad**.

**Lo más urgente que te toca hacer a ti:** rotar la clave secreta de Supabase, que se vio en una captura de pantalla (sección 4).

**Resultado de las pruebas:** antes del arreglo pasaban **10 de 17** pruebas. Después pasan **26 de 26**: las 17 originales más 9 unitarias nuevas.

---

## 2. Stack revisado

| Pieza | Tecnología |
|---|---|
| Web y servidor | Next.js 15.5 (App Router), React 19, en Vercel |
| Base de datos y auth | Supabase (Postgres + RLS, Auth con Google, Storage, Realtime, pg_cron) |
| Autenticación | Solo Google OAuth (no hay contraseñas propias); rol admin por la tabla `admin_emails` |
| Pagos | No hay pasarela: comprobante subido por el comprador y aprobación manual del admin |
| Mensajería | Bot whatsapp-web.js en el PC del dueño (lee `whatsapp_outbox` con la clave secreta) |

**Puntos de la lista original que no aplican:**

- **Hash de contraseñas, recuperación de contraseña y verificación de correo:** no existen, porque Google gestiona el login.
- **Webhook firmado de pasarela:** no hay pasarela. El equivalente, que el servidor calcule el precio y el admin confirme el pago, se verificó.

---

## 3. Hallazgos

| # | Hallazgo | Severidad | Archivo / línea | Qué hice | Estado |
|---|---|---|---|---|---|
| H1 | Clave secreta de Supabase (`service_role`) visible en una captura compartida en el chat | **Crítica** | `.env.local` (no está en git) | Pasos de rotación (sección 4) | **Requiere acción tuya** |
| H2 | Sin protección CSRF: los POST aceptaban cualquier `Origin`, y `/api/lookup` leía JSON aunque llegara como `text/plain` | Alta | `src/middleware.ts:13` | El middleware rechaza con 403 todo POST/PUT/PATCH/DELETE de otro origen y lo registra. `/api/lookup` exige `application/json` y `/api/orders` exige `multipart/form-data` | Arreglado y probado |
| H3 | Faltaban cabeceras de seguridad (CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy); se anunciaba `X-Powered-By: Next.js` | Alta | `next.config.mjs:7-41` | Cabeceras en todas las rutas, `poweredByHeader: false` y sin source maps en producción | Arreglado y probado |
| H4 | Redirección abierta en `/login?next=` cuando el usuario ya tiene sesión | Media | `src/app/login/page.tsx:2,16`; `src/app/auth/callback/route.ts:9` | `safeNextPath()`: solo rutas internas; bloquea `//`, `/\`, `https:` y caracteres de control | Arreglado y probado |
| H5 | El comprobante se validaba por el tipo que declara el navegador, y se subía antes de comprobar que la rifa existiera | Media | `src/app/api/orders/route.ts:74,84` | Firma de bytes (JPEG, PNG, WebP, PDF), nombre regenerado con UUID y subida solo si la rifa está publicada | Arreglado y probado |
| H6 | Sin validación con esquema en `/api/orders`: lista de números sin tope y nombre sin largo máximo | Media | `src/app/api/orders/route.ts:39`; `src/lib/security.ts` | `validateOrderInput()`: UUID, método en lista blanca, nombre de 5 a 80 caracteres sin `<>`, cédula, celular, máximo 500 números enteros, monto de abono acotado. La base de datos sigue validando por su lado | Arreglado y probado |
| H7 | La consulta de boletas solo tenía límite por IP: un atacante con muchas IP podía probar celulares para una cédula | Baja-media | `src/app/api/lookup/route.ts:33` | Límite adicional de 10 consultas por cédula cada hora | Arreglado y probado |
| H8 | Enlaces del admin (banners, redes, multimedia) aceptaban `javascript:`/`data:`: XSS si se compromete la cuenta del admin | Baja | `src/components/media/media-view.tsx:30`; `social-links.tsx` | `safeHref()`: solo `http(s)` o rutas internas | Arreglado y probado (unitario) |
| H9 | `/api/share-image` y la imagen OG descargaban desde el servidor cualquier URL de logo o imagen (SSRF limitado a valores del admin); el logo se pedía al host de la propia petición | Baja | `src/lib/share-card.tsx:41` | Solo `https` público (bloquea localhost, IP privadas y metadatos de la nube), sin redirecciones, con tiempo máximo y tope de tamaño; el logo local se lee del disco | Arreglado y probado (unitario) |
| H10 | `/api/share-image` es pública y genera imágenes (consume CPU) sin caché en la CDN | Baja | `src/app/api/share-image/[id]/route.tsx:39` | `s-maxage=600` + `stale-while-revalidate` y validación de UUID | Arreglado y probado |
| H11 | Verificación de admin duplicada en 3 rutas y sin registro de intentos | Baja | `src/lib/admin-guard.ts:9` | `requireAdmin()` central: verifica el rol en el servidor en cada petición y registra el intento fallido | Arreglado y probado |
| H12 | `/api/admin/reminders` devolvía el error interno de la base de datos | Baja | `src/app/api/admin/reminders/route.ts:107` | Mensaje genérico al cliente y detalle solo en el log del servidor | Arreglado |
| H13 | No había registro de actividad sospechosa | Media | `supabase/006_seguridad.sql`; `src/lib/security-log.ts` | Tabla `security_events` (solo el admin la lee), auditoría automática de cambios de rol, limpieza a los 90 días y página **Admin → Seguridad** | Código listo; **requiere que ejecutes la migración 006** |
| H14 | `npm audit` (web): `postcss` interno de Next.js (1 alta, 1 moderada) | Baja en la práctica | `node_modules/next` | Solo afecta al proceso de build con CSS propio, no a los visitantes. El arreglo exige Next 16, que rompe compatibilidad | Pendiente (sección 5) |
| H15 | `npm audit` (bot): 16 avisos (11 altos) en la cadena puppeteer → whatsapp-web.js | Baja | `bot/package.json` | Corre solo en tu PC y no recibe tráfico de internet. El "arreglo" de npm baja whatsapp-web.js a 1.34.2, lo que puede romper el bot | Pendiente (sección 5) |
| H16 | Las cookies de sesión de Supabase no son `HttpOnly` | Baja | `@supabase/ssr` | Es el diseño de Supabase: el navegador las necesita. Se mitiga con CSP, `SameSite=Lax` y `Secure` en HTTPS | Aceptado (riesgo documentado) |
| H17 | La CSP permite `'unsafe-inline'` en scripts | Baja | `next.config.mjs` | Next.js inyecta scripts de hidratación; usar `nonce` exige rediseñar el renderizado. Aun así se bloquean scripts de otros dominios, `object`, `<base>`, formularios externos y que la página se meta en un iframe | Aceptado (sección 6) |

### Verificado sin problemas

- **Secretos en el navegador:** solo se usan variables `NEXT_PUBLIC_` públicas por diseño (URL, clave anónima, URL del sitio, marca y WhatsApp). `SUPABASE_SERVICE_ROLE_KEY` solo se lee en `src/lib/supabase/admin.ts`, `src/lib/security-log.ts` y el bot.
- **Historial de git:** al momento del escaneo había 1 commit (más el de diseño hecho hoy, sin secretos). Nunca se versionó un `.env` (solo los `.env.example` sin valores). La búsqueda de patrones (`sb_secret_`, JWT `eyJhbGciOiJIUzI1NiIs`, tokens de Facebook `EAA…`, `service_role`) dio **0 coincidencias**. No se usó gitleaks porque no está instalado: la búsqueda se hizo con `git log --all -p` y expresiones regulares equivalentes.
- **`.gitignore`:** cubre `.env`, `.env.local`, `bot/.env`, la sesión de WhatsApp y `node_modules`. `.env.example` no tiene valores reales; se le agregó un aviso sobre `NEXT_PUBLIC_`.
- **Archivos expuestos:** `public/` solo contiene `logo.png`. No hay backups, dumps, logs ni rutas de depuración. En producción no hay source maps ni stack traces: Next.js los oculta y `publicErrorCode()` traduce los errores de la base de datos a códigos fijos.
- **SQL:** todo pasa por el cliente de Supabase o por RPC con parámetros. Las funciones SQL usan parámetros tipados y no hay SQL armado concatenando texto.
- **XSS:** no hay `dangerouslySetInnerHTML`, `innerHTML` ni `eval`. React escapa todo el texto.
- **RLS:**
  - Activado en todas las tablas: `users`, `raffles`, `tickets`, `transactions`, `transaction_payments`, `payment_methods`, `admin_emails`, `site_settings`, `media_items`, `notifications`, `rate_limits`, `whatsapp_outbox`, `bot_status` y `security_events`.
  - El usuario no puede cambiarse el rol: lo impide el trigger `protect_user_columns`.
  - Las funciones `admin_*` llaman a `assert_admin()`.
  - `create_guest_order` y `hit_rate_limit` solo pueden ejecutarse con la clave de servidor (`service_role`).
- **Precio:** `create_guest_order` calcula `ticket_price × cantidad` desde la tabla `raffles`. El navegador no envía el total. El monto declarado en un abono se valida contra el total y el porcentaje mínimo, y aun así el admin debe registrar el pago real.
- **IDOR:** la consulta de boletas exige cédula **y** celular. Los comprobantes están en un bucket privado y solo el admin crea enlaces firmados de 10 minutos.
- **IP en los límites de peticiones:** Vercel sobrescribe `X-Forwarded-For` y no deja pasar IPs externas, así que en producción no se puede falsificar ([documentación de Vercel](https://vercel.com/docs/headers/request-headers)). Las pruebas lo falsifican solo en local para aislar cada caso.

---

## 4. Lo que tienes que hacer tú

### 4.1 Rotar la clave secreta de Supabase (CRÍTICO)

La clave se vio en una captura. Aunque no está en git, cualquiera que tenga esa imagen puede leer y modificar **toda** la base de datos.

1. Entra a **Supabase → Project Settings → API Keys**.
2. Si usas las claves nuevas (`sb_secret_…`):
   1. En **Secret keys**, pulsa **Create new secret key** y copia la nueva.
   2. Ve a la clave vieja, abre el menú **⋯** y elige **Delete** (o **Revoke**).
3. Si usas la legacy `service_role` (JWT): en **JWT Keys / Legacy API keys** genera un nuevo JWT secret. Esto invalida la `anon` y la `service_role` viejas, así que también hay que actualizar `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Reemplaza el valor en estos 3 sitios:
   - `C:\Users\marco\Downloads\rifas-colombia\rifas-colombia\.env.local` → `SUPABASE_SERVICE_ROLE_KEY`
   - `C:\Users\marco\Downloads\rifas-colombia\rifas-colombia\bot\.env` → `SUPABASE_SERVICE_ROLE_KEY`
   - **Vercel → Project → Settings → Environment Variables** → `SUPABASE_SERVICE_ROLE_KEY` (Edit → Save) y luego **Deployments → ⋯ → Redeploy**.
5. Reinicia el bot.

Para comprobarlo, haz una compra de prueba: si funciona, la clave nueva está bien puesta.

### 4.2 Ejecutar la migración 006

1. **Supabase → SQL Editor → New query**.
2. Abre `supabase\006_seguridad.sql` en tu PC, copia **todo** con Ctrl+A y Ctrl+C, pégalo y dale **Run**.
3. Si sale el aviso de RLS, elige **Run and enable RLS**. Esta vez sí se crea una tabla, y ya trae RLS.
4. Comprueba que en **Admin → Seguridad** ya no aparece el aviso amarillo.

### 4.3 Verificar el RLS en la base real

Pega esto en el SQL Editor. Debe salir **0 filas**: ninguna tabla sin RLS.

```sql
select tablename from pg_tables
where schemaname = 'public' and rowsecurity = false;
```

### 4.4 Publicar

Desde la carpeta del proyecto, ejecuta `git push`. Vercel publica solo.

Después prueba en la página publicada:
- una compra con comprobante;
- el video de TikTok;
- el login de admin.

Si algún video o imagen deja de verse, la causa sería la CSP: avísame qué enlace era.

### 4.5 Recomendado en Supabase

- **Authentication → URL Configuration:** deja en *Redirect URLs* solo tus dominios reales: `https://rifas-colombia-rose.vercel.app/**` y, para desarrollo, `http://localhost:3000/**`.
- **Authentication → Rate Limits:** revisa que los valores por defecto estén activos.
- **Google Cloud Console → OAuth:** deja la app en "Prueba" o limita los usuarios de prueba mientras solo tú entres al admin.

---

## 5. Dependencias

| Paquete | Situación | Recomendación |
|---|---|---|
| `next` 15.5.29 → `postcss` interno | 1 alta y 1 moderada, ambas del procesamiento de CSS **en el build** | Pasar a Next 16 en una actualización aparte, con pruebas. No urgente |
| `bot` → `whatsapp-web.js` / `puppeteer` | 11 altas y 5 moderadas (`basic-ftp`, `extract-zip`, `zod`, `glob`, `minimatch`): rutas que el bot no usa (FTP, ZIP, proxies PAC) | Actualizar cuando whatsapp-web.js publique una versión con puppeteer corregido (`npm outdated` dentro de `bot/`). No aplicar `npm audit fix --force`: baja de versión y puede romper el bot |
| Paquetes sin uso | Revisados los 14 de la web: todos se usan | Nada que eliminar |

---

## 6. Evidencia de las pruebas

Comando: `npm run build && npx next start -p 3100`, luego `npm run test:security`. No son destructivas: las compras de prueba usan una rifa que no existe.

| Prueba (qué se intentó) | Antes | Después |
|---|---|---|
| Cabeceras de seguridad en `/` | ✖ "falta Content-Security-Policy" | ✔ CSP, HSTS (2 años), DENY, nosniff, Referrer, Permissions; sin X-Powered-By |
| `/admin` sin sesión | ✔ redirige a /login | ✔ |
| `/api/admin/report`, `/reminders` y `/social/publish` sin sesión | ✔ 401/403 | ✔ 401/403, y ahora queda registrado |
| POST desde `Origin: https://sitio-malicioso.example` a `/api/lookup`, `/api/orders`, `/api/admin/reminders` y `/auth/signout` | ✖ `/api/lookup` respondió **200** | ✔ 403 en los 4 |
| `/login?next=//sitio-malicioso.example` (y `/\…`, `https://…`) | ✖ el destino llegaba al botón de login | ✔ el botón apunta a `/admin` |
| Comprobante: texto con `<script>` llamado `comprobante.png` (`image/png`) | ✖ se subió y falló después con `RAFFLE_NOT_AVAILABLE` | ✔ 400 `INVALID_FILE`, sin subir nada |
| Archivo `.html` (`text/html`) | ✔ 400 `INVALID_FILE` | ✔ |
| 5.000 números en una compra | ✖ llegó a la base de datos (`RAFFLE_NOT_AVAILABLE`) | ✔ 400 `TOO_MANY_NUMBERS` antes de tocar la base de datos |
| Nombre de 500 caracteres | ✖ llegó a la base de datos | ✔ 400 `INVALID_BUYER_NAME` |
| Inyección SQL en la consulta (`1' OR '1'='1`, `… OR 1=1 --`) | ✔ sin datos, sin error 500 | ✔ |
| 17 consultas seguidas desde la misma IP | ✔ 429 | ✔ 429, y queda registrado |
| La misma cédula desde 12 IP distintas | ✖ 200 en todas | ✔ 429 al pasar de 10 |
| `/api/share-image/' or 1=1--` | ✔ 404 | ✔ 404 sin consultar la base de datos |
| Supabase directo con la clave pública: leer `transactions`, `users`, `transaction_payments`, `notifications`, `whatsapp_outbox`, `rate_limits`, `admin_emails`, `bot_status` y `security_events` | ✔ 0 filas | ✔ 0 filas |
| Supabase directo: ver rifas en borrador | ✔ 0 | ✔ 0 |
| Supabase directo: ejecutar `admin_approve`, `admin_reject`, `admin_register_payment`, `admin_extend`, `hit_rate_limit` y `create_guest_order` | ✔ rechazadas (≥400) | ✔ |
| Supabase directo: listar o descargar comprobantes | ✔ denegado | ✔ |
| Unitarias: `safeNextPath`, `isSameOrigin`, `safeHref` (`javascript:`/`data:`), SSRF (`169.254.169.254`, `127.0.0.1`, `[::1]`…), firma de archivos (HTML, SVG, EXE y GIF rechazados) y esquema de compra (12 casos malos) | — | ✔ 9 de 9 |
| **Total** | **10 de 17** | **26 de 26** |

**Regresión en navegador real** (build de producción en local):

- La página principal y la de la rifa cargan sin ningún error de CSP en la consola.
- La cuadrícula muestra 100 números y el indicador **En vivo** se conecta a Supabase Realtime.
- El video de TikTok del carrusel se reproduce.
- Una consulta legítima desde el propio sitio responde 200, y una compra legítima pasa la validación.

**No se pudo probar en local:** el login con Google en el puerto 3100, porque ese puerto no está en las Redirect URLs de Supabase. La parte de admin con sesión se verificó leyendo el código. Conviene probarla en la página publicada después del push.

---

## 7. Riesgos que quedan y recomendaciones

1. **No hay entorno de pruebas separado.** La app local usa la misma base de datos que producción. Recomiendo crear un segundo proyecto gratis de Supabase ("staging") para probar migraciones y compras reales sin tocar datos de clientes.
2. **CSP con `'unsafe-inline'`.** Si en el futuro se quiere endurecer, se puede pasar a CSP con *nonce* (Next.js lo soporta vía middleware) a cambio de renderizar todo dinámicamente.
3. **El bot guarda la clave secreta en tu PC.** Cualquiera con acceso a tu PC puede leer `bot\.env`. Mantén el PC con contraseña y antivirus. Una mejora futura es una función de Supabase (Edge Function) que entregue al bot solo la bandeja de mensajes, con una clave limitada.
4. **La consulta por cédula y celular es "conocimiento", no contraseña.** Alguien que conozca ambos datos de otra persona puede ver sus boletas, aunque no sus pagos ni comprobantes. Si eso preocupa, se puede agregar un código de compra o un código enviado por WhatsApp.
5. **Next 16 y las dependencias del bot:** actualizar en una tanda aparte (sección 5).
6. **Monitoreo:** revisa **Admin → Seguridad** una vez por semana. Muchos `csrf_blocked` o `rate_limited` desde la misma IP indican que alguien está probando la página.
7. **Legal:** las IP y cédulas son datos personales (Ley 1581 de 2012). Se guardan 90 días en `security_events`; menciónalo en tu política de tratamiento de datos.

---

## 8. Actualización — superficie nueva de las fases 8 a 12

| # | Cambio | Riesgo revisado | Prueba |
|---|---|---|---|
| S1 | `POST /api/privacy`: centro de privacidad del titular | Enumeración de cédulas o celulares, spam al WhatsApp del dueño, CSRF | Valida el formato; límite por IP (10/10 min) y por cédula (10/h, compartido con la consulta); exige JSON; la protección CSRF del middleware aplica; a quien no compró le responde 404 sin revelar nada. Tests: "centro de privacidad…" y CSRF ✔ |
| S2 | `POST /api/admin/privacy`: anonimizar, resolver y purgar comprobantes | Acceso sin ser admin; borrado masivo | `requireAdmin()` en el servidor + `assert_admin()` dentro de la función SQL; la anonimización no toca compras activas; confirmación en la interfaz. Test: sin sesión → 401 ✔ |
| S3 | Migración 007: tablas `consent_records`, `data_requests` y `whatsapp_optouts` | Lectura pública de datos personales | RLS activo; el público no tiene permisos (`revoke all`); solo el admin lee. Los consentimientos guardan un **hash** del titular, no la cédula |
| S4 | Checkout: consentimientos por finalidad | Saltarse la casilla desde fuera del navegador | El servidor exige `adult`, `consentTerms` y `consentPrivacy` (`ADULT_REQUIRED` / `CONSENT_REQUIRED`). Tests ✔ |
| S5 | Precio | Diferencia entre lo mostrado y lo cobrado | Fórmula única + verificación en el servidor tras crear la orden + 5 tests ✔ |
| S6 | `/perfil` (v1) eliminado | Recolección innecesaria accesible a cualquier cuenta de Google | `GET /perfil` → 404 ✔ |
| S7 | Videos de terceros | Peticiones a terceros sin consentimiento | Navegador limpio: solo `localhost` y `supabase.co` antes de aceptar ✔ |

**Total de pruebas automáticas:** 38 de 38 ✔ (`npm run test:security`). Accesibilidad: `npm run test:a11y`, todas las páginas medidas con 100.
