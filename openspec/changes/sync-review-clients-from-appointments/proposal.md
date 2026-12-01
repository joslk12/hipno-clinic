# Proposal

## Why

Hoy los clientes de reseñas por invitación solo se registran manualmente en `/admin/resenas`. Cuando alguien agenda una cita, el equipo tiene que volver a capturar su nombre, correo o WhatsApp para poder enviarle una invitación, lo que duplica trabajo y abre la puerta a errores. Además, no existe ninguna protección contra clientes duplicados: dos altas con el mismo correo o WhatsApp conviven sin aviso.

## What Changes

- Al registrar una cita, crear automáticamente el cliente de reseñas si el correo o el WhatsApp no existen.
- Si el cliente ya existe, completar solo el contacto que falte (correo o WhatsApp) y conservar el existente.
- Nunca modificar el nombre de un cliente existente desde una cita; el nombre solo se edita en el panel.
- Normalizar el correo (minúsculas y sin espacios) y el WhatsApp (dígitos con código de país; México por defecto) para comparar identidades.
- Si el correo y el WhatsApp coinciden con clientes distintos, no fusionar ni modificar ninguno; registrar el caso para revisión manual.
- Ejecutar la sincronización como best-effort después de reservar: un fallo de clientes no revierte la cita ni altera la respuesta pública.

## Capabilities

### Modified Capabilities

- `review-invitations`: los clientes pueden originarse en una cita y la identidad se resuelve por correo o WhatsApp sin duplicar ni sobrescribir el nombre.

## Impact

- **Backend**: nuevo `netlify/lib/review-invitations/client-sync.ts`; `netlify/lib/appointments/handlers.ts` recibe una dependencia opcional `clientSync`; `netlify/functions/appointments.ts` cablea el sincronizador con el store de clientes.
- **Datos**: sin cambios de esquema ni migración. Se siguen usando `review_clients` (Postgres) o `client:<id>` (Blobs) mediante `ClientStore`.
- **Frontend**: sin cambios; el panel de reseñas verá a los nuevos clientes en su listado habitual.
- **Fuera de alcance**: unificar clientes históricos duplicados, aplicar unicidad a las altas manuales del panel, borrar clientes al cancelar una cita y rellenar clientes de citas anteriores.
- **Riesgo**: dos citas simultáneas con el mismo contacto podrían crear dos clientes; se acepta porque no hay índice único y añadirlo fallaría con los duplicados existentes.
