# Spec Delta

## Purpose

Los clientes de reseñas por invitación se crean y completan automáticamente a partir de las citas, sin duplicar identidades y sin cambiar el nombre que el administrador haya definido.

## ADDED Requirements

### Requirement: Alta automática de clientes desde citas

Al registrar una cita, el sistema SHALL buscar un cliente de reseñas por el correo normalizado o por el WhatsApp normalizado con código de país. Si no existe, SHALL crear un cliente con el nombre capturado en la cita. Si existe, SHALL completar únicamente los datos de contacto que falten. El sistema MUST NOT modificar el nombre de un cliente existente desde una cita.

#### Scenario: Cliente nuevo desde una cita

- **WHEN** se registra una cita con un correo y un WhatsApp que no pertenecen a ningún cliente
- **THEN** se crea un cliente con el nombre de la cita, el correo en minúsculas y el WhatsApp con código de país

#### Scenario: Cliente existente sin WhatsApp

- **WHEN** se registra una cita cuyo correo ya pertenece a un cliente sin WhatsApp
- **THEN** se guarda el WhatsApp de la cita en ese cliente y se conserva su nombre y su fecha de creación

#### Scenario: Cliente existente sin correo

- **WHEN** se registra una cita cuyo WhatsApp ya pertenece a un cliente sin correo
- **THEN** se guarda el correo de la cita en ese cliente y se conserva su nombre y su fecha de creación

#### Scenario: El nombre no se sobrescribe

- **WHEN** se registra una cita con un nombre distinto al de un cliente existente identificado por su correo o WhatsApp
- **THEN** el cliente conserva el nombre que tenía en el panel

#### Scenario: Contactos ya completos

- **WHEN** un cliente ya tiene correo y WhatsApp y se registra una cita con esos mismos contactos
- **THEN** no se crea otro cliente ni se modifican sus datos

#### Scenario: Contactos en clientes distintos

- **WHEN** el correo de la cita coincide con un cliente y el WhatsApp coincide con otro cliente distinto
- **THEN** no se fusionan, no se modifican y no se crea un tercer cliente

#### Scenario: Sincronización best-effort

- **WHEN** la búsqueda o el guardado del cliente falla después de reservar la cita
- **THEN** la cita permanece reservada y la respuesta pública conserva su contrato habitual
