# Tasks

## 1. Backend

- [x] 1.1 Crear `netlify/lib/review-invitations/client-sync.ts` con normalización de correo y WhatsApp, búsqueda por contacto y creación sin duplicados.
- [x] 1.2 Resolver la identidad con reglas explícitas para coincidencias cruzadas y no modificar clientes ambiguos.
- [x] 1.3 Completar solo los contactos faltantes y no reescribir el nombre ni los contactos existentes.
- [x] 1.4 Enganchar la sincronización después de `reserveAppointment` y antes de la notificación, en modo best-effort.
- [x] 1.5 Cablear `clientSync` en `netlify/functions/appointments.ts` con `getReviewClientStore()`.

## 2. Pruebas

- [x] 2.1 Unitarios de normalización de WhatsApp y del nombre recortado.
- [x] 2.2 Unitarios de creación, relleno de WhatsApp, relleno de correo, datos completos y nombre intacto.
- [x] 2.3 Unitarios del caso ambiguo entre dos clientes distintos y del caso sin contactos utilizables.
- [x] 2.4 Pruebas del handler de citas: sincroniza tras reservar, no sincroniza en un `409` y no revierte la cita si falla.

## 3. Verificación

- [x] 3.1 `npm run typecheck`, `npm run lint` (0 errores, 2 warnings `v-html` previos), `npm test` (337 pruebas) y `npm run build`.
- [x] 3.2 `CI=1 npx playwright test` (95 pruebas E2E).
- [x] 3.3 `npx openspec validate sync-review-clients-from-appointments --strict` (válido).
- [x] 3.4 Commiteado (`274198b`), pusheado y desplegado: deploy `ready`; `POST /api/appointments` con horario inválido responde `400`, `/api/admin/review-clients` responde `401` sin sesión, `/api/appointments/slots` y `/api/blog/posts` responden `200`. `public/sitemap.xml` restaurado antes del commit.
