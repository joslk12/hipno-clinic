# Design

## Context

El alta pública de citas vive en `createCreateAppointmentHandler` (`netlify/lib/appointments/handlers.ts`). La reserva se materializa y se inserta con una restricción de unicidad por horario; después se envía la notificación de forma best-effort. No hay transacciones disponibles en el código.

Los clientes de reseñas se guardan en `review_clients` cuando hay base de datos y en Blobs (`client:<id>`) cuando no la hay. `ClientStore` solo ofrece `listClients`, `getClient`, `saveClient` y `deleteClient`, sin búsqueda por contacto ni índice único de correo o WhatsApp.

## Decisions

### 1. Punto de enganche

La sincronización se ejecuta **después** de que `reserveAppointment` devuelve la cita creada y **antes** de la notificación, dentro de su propio `try/catch`. Si se hiciera antes de reservar, un intento que termina en `409` crearía un cliente sin cita. Si se hiciera dentro de la reserva, habría que ampliar el store con transacciones que hoy no existen.

El handler recibe una dependencia opcional `clientSync`, de modo que las pruebas y cualquier otro consumidor puedan omitirla. La función de Netlify la cablea con `createAppointmentClientSync(getReviewClientStore())`.

### 2. Normalización de identidad

- **Correo**: `trim().toLowerCase()`, igual que `validateClientInput`.
- **WhatsApp**: se extraen los dígitos y se recompone con `detectPhoneCountry`, `nationalPhone` y `joinPhone` de `src/utils/phoneCountries.ts`. Si el número no trae código de país se asume México (`52`), la misma convención del formulario del panel. Solo se usa como contacto si quedan entre 8 y 15 dígitos, el rango que acepta el panel.
- La comparación es exacta sobre esos valores canónicos. No se comparan sufijos ni se adivinan códigos de país ambiguos.

### 3. Resolución de identidad

Se listan los clientes y se calculan dos conjuntos de ids: los que coinciden por correo y los que coinciden por WhatsApp.

- Sin coincidencias: se crea un cliente nuevo con el nombre de la cita.
- Una coincidencia por correo o WhatsApp: se usa ese cliente.
- Coincidencia por ambos al mismo cliente: se usa ese cliente.
- Varias coincidencias por WhatsApp: ambiguo.
- Varias coincidencias por correo y ninguna por WhatsApp: ambiguo.
- Correo y WhatsApp que apuntan a clientes distintos: ambiguo.
- Correo duplicado pero WhatsApp único que apunta a uno de ellos: se usa el del WhatsApp, porque el teléfono resuelve la identidad.

En los casos ambiguos no se escribe nada y se registra un aviso en el log. No se fusionan clientes ni se reasignan contactos porque hacerlo mezclaría identidades y podría dejar datos personales en el cliente equivocado.

### 4. Creación y actualización

Al crear: `name` sale del nombre de la cita (recortado a 80 caracteres, el máximo del cliente), `createdAt` y `updatedAt` usan el mismo instante y el correo/WhatsApp se guardan normalizados.

Al actualizar: se parte del cliente existente y solo se rellenan `email` o `whatsapp` cuando están vacíos. El nombre nunca se reescribe. Si no falta ningún contacto, no se guarda nada ni se toca `updatedAt`.

### 5. Sin cambios de esquema

No se añade un índice único porque `review_clients` puede contener duplicados históricos y `initializeDatabase()` fallaría al crear el índice. La protección es de aplicación y cubre el flujo secuencial; una carrera entre dos citas simultáneas del mismo contacto queda documentada como riesgo aceptado.

## Alternatives considered

- **Reutilizar `PATCH /api/admin/review-clients`**: valida y guarda el nombre, exige sesión administrativa y no busca por contacto; se descartó.
- **Añadir `findByContact` a `ClientStore`**: evita listar todos los clientes, pero duplica lógica en los stores de Blobs y Postgres y no cambia el resultado para el volumen actual de la clínica.
- **Fusionar automáticamente clientes con contactos cruzados**: resolvería el caso ambiguo, pero puede unir a dos personas distintas; se prefiere no tocar datos y dejar el aviso.
- **Bloquear la cita si falla la sincronización**: rompería la garantía de reserva y la experiencia pública por un dato auxiliar.

## Risks

- La lista completa de clientes se lee en cada cita. Con el volumen esperado es aceptable; si crece, conviene mover la búsqueda al store.
- Los números sin código de país se asumen mexicanos. Un visitante extranjero que escriba solo su número nacional podría quedar con un WhatsApp incorrecto; el formulario ya está orientado a México.
- El nombre de la cita se recorta a 80 caracteres al crear el cliente; el panel permite corregirlo después.
- Las carreras simultáneas pueden crear duplicados. No afectan a la cita y se pueden limpiar manualmente desde el panel.
