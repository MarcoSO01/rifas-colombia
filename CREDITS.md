# Créditos y licencias — Iñistare Sorteos

Inventario de tipografías, íconos, imágenes, videos y librerías visibles en la página, revisado el 30 de noviembre de 2026.
**Estado:** ✅ uso comercial permitido · ⚠️ requiere confirmación o reemplazo · ❓ origen desconocido.

## 1. Tipografías

| Recurso | Dónde se usa | Origen | Licencia | Estado |
|---|---|---|---|---|
| **Inter** (Rasmus Andersson) | Texto general (`src/app/layout.tsx`) | Google Fonts, servida desde el propio sitio con `next/font` | SIL Open Font License 1.1 | ✅ |
| **Exo 2** (Natanael Gama) | Títulos, y las imágenes para redes (`src/lib/share-card.tsx` la descarga de Google Fonts en el servidor) | Google Fonts | SIL Open Font License 1.1 | ✅ |

La OFL permite el uso comercial y no exige atribución visible en la página. Las fuentes no se venden por separado.

## 2. Íconos

| Recurso | Dónde | Origen | Licencia | Estado |
|---|---|---|---|---|
| Íconos de interfaz (`lucide-react`) | Toda la app | lucide.dev | ISC (algunos íconos derivan de Feather, MIT) | ✅ |
| Logos de Facebook, Instagram, TikTok y WhatsApp (`src/components/social/icons.tsx`) | Pie de página y botón de WhatsApp | Trazados SVG del estilo de Simple Icons (CC0) | Los trazados son de dominio público. **Los logos son marcas registradas** de sus dueños: se usan solo para enlazar a sus perfiles, como permiten sus guías de marca | ✅ (sin modificar colores ni formas) |
| Logo "G" de Google (`src/components/layout/google-button.tsx`) | Botón "Continuar con Google" del login | Google | Marca de Google; uso permitido en botones de inicio de sesión según sus guías de marca | ✅ |

## 3. Imágenes y logos propios

| Recurso | Dónde | Origen | Estado |
|---|---|---|---|
| `public/logo.png` y `src/app/icon.png` (logo Iñistare) | Encabezado, inicio, favicon e imágenes para redes | Entregado por el dueño de la marca | ⚠️ **Confirma** que el logo es tuyo (lo diseñaste o lo compraste con cesión de derechos). [COMPLETAR: autor o diseñador] |

## 4. Contenido subido desde el panel (base de datos)

| Recurso | Ubicación | Observación | Estado |
|---|---|---|---|
| Imagen principal de "rifa dicembrina" (`raffles/1795389860356-images.jpg`) | Tarjeta y carrusel de la rifa | El nombre `images.jpg` suele indicar una imagen descargada de un buscador | ❓ **Origen desconocido**: reemplazar |
| Banner "DRIVE LUXURY BIKE" (`media/…/1795390385571-uwh8h.jpg`, sección Fotos y videos) | Página de la rifa | Es una **plantilla de stock** (dice "LOGO HERE", "CONTACT NOW", "image not included"). Las plantillas de Freepik/Envato/Canva tienen licencias con condiciones (atribución, plan pago, prohibición de reventa) | ⚠️ Verifica la licencia de donde la bajaste, o reemplázala |
| Galería "Moto 0Km!" (`media/…/1795326169871-315fz.jpg`) | Carrusel del premio | No se pudo determinar su origen | ❓ Reemplazar o confirmar |
| Imagen para redes (`media/…/1795390423241-rr39m.jpg`) | Fotos y videos | La generó la propia app, pero contiene la foto de la moto de arriba (y el texto "localhost:3000") | ⚠️ Regenerarla cuando la foto del premio sea propia |
| Video de TikTok `@marc_so/video/7527152752401714438` | Galería de la rifa | Se muestra con el **reproductor oficial de TikTok**, que permiten sus términos, y el autor conserva sus derechos. Aparecen personas: si no es tu video, no lo presentes como si lo fuera | ⚠️ Mejor usar un video propio |
| Video de YouTube `E8cv_L0wf-c` | Inicio y "¿Cómo se juega?" | Se muestra con el reproductor oficial de YouTube (sin cookies hasta que el visitante acepte) | ✅ si el video es tuyo o permite insertarse |

### Reemplazos recomendados

1. **Lo mejor y más honesto:** fotos y video **del premio real** tomados por ti (celular, buena luz, varios ángulos). Además evita mostrar una moto distinta a la que se rifa, lo que podría engañar al comprador (Ley 1480 de 2011, información veraz).
2. Para fondos o banners genéricos, usa imágenes con licencia libre para uso comercial, como [Unsplash](https://unsplash.com/license) o [Pexels](https://www.pexels.com/license/), o plantillas de Canva con su licencia vigente. Guarda el enlace de cada una en esta tabla.

## 5. Librerías de software (licencias de código)

| Paquete | Licencia |
|---|---|
| next, react, react-dom | MIT |
| @supabase/supabase-js, @supabase/ssr | MIT |
| tailwindcss, tailwind-merge, tailwindcss-animate, clsx | MIT |
| class-variance-authority | Apache-2.0 |
| @radix-ui/react-dialog, @radix-ui/react-slot | MIT |
| lucide-react | ISC |
| sonner | MIT |
| canvas-confetti | ISC |
| Bot: whatsapp-web.js | Apache-2.0 |
| Bot: qrcode-terminal | ⚠️ No declara licencia en su `package.json`: revisar el archivo LICENSE del paquete antes de redistribuir el bot |
| Bot: dotenv | BSD-2-Clause |
| Bot: @supabase/supabase-js | MIT |

Versiones verificadas en `node_modules` el 30/11/2026. Ninguna de estas licencias exige mostrar atribución en la página. Sí exigen conservar sus avisos de licencia, que vienen dentro de `node_modules`. Las licencias Apache-2.0 exigen conservar también el aviso NOTICE si existe.
