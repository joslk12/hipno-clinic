import { randomUUID } from 'node:crypto'
import type { ReviewClient } from '../../../src/types/review-invitations'
import {
  detectPhoneCountry,
  joinPhone,
  nationalPhone,
  phoneDigits
} from '../../../src/utils/phoneCountries'
import type { ClientStore } from './store'

export interface AppointmentClientContact {
  name: string
  email: string
  phone: string
}

export type ClientSyncOutcome = 'created' | 'updated' | 'unchanged' | 'ambiguous' | 'skipped'

export interface ClientSyncResult {
  outcome: ClientSyncOutcome
  clientId?: string
}

export interface ClientSyncOptions {
  now?: () => Date
  generateId?: () => string
}

/** Los clientes de reseñas aceptan nombres de 2 a 80 caracteres. */
export const CLIENT_NAME_MAX = 80
const WHATSAPP_MIN_DIGITS = 8
const WHATSAPP_MAX_DIGITS = 15

export function normalizeClientEmail(value: string): string {
  return value.trim().toLowerCase()
}

/**
 * Deja el teléfono como dígitos con código de país. Si no trae código, asume
 * México, igual que el formulario del panel de clientes.
 */
export function canonicalWhatsapp(value: string): string {
  const digits = phoneDigits(value)
  if (!digits) return ''

  const country = detectPhoneCountry(digits)
  return joinPhone(country.dial, nationalPhone(digits, country))
}

/** Solo se guarda como WhatsApp un número que cumple la longitud del panel. */
function usableWhatsapp(value: string): string {
  const canonical = canonicalWhatsapp(value)
  return canonical.length >= WHATSAPP_MIN_DIGITS && canonical.length <= WHATSAPP_MAX_DIGITS
    ? canonical
    : ''
}

/** El nombre de la cita puede medir hasta 120; el cliente admite 80. */
export function clientNameFromAppointment(value: string): string {
  return value.trim().slice(0, CLIENT_NAME_MAX).trim()
}

function matchesEmail(client: ReviewClient, email: string): boolean {
  return email !== '' && normalizeClientEmail(client.email) === email
}

function matchesWhatsapp(client: ReviewClient, whatsapp: string): boolean {
  return whatsapp !== '' && canonicalWhatsapp(client.whatsapp) === whatsapp
}

function uniqueIds(clients: ReviewClient[]): string[] {
  return [...new Set(clients.map((client) => client.id))]
}

/**
 * Decide qué cliente corresponde a los contactos de una cita. El WhatsApp
 * resuelve la identidad cuando el correo está duplicado, pero dos contactos que
 * apuntan a clientes distintos nunca se fusionan.
 */
function resolveClientId(byEmail: string[], byWhatsapp: string[]): string | null | 'ambiguous' {
  if (byWhatsapp.length > 1) return 'ambiguous'
  if (byWhatsapp.length === 0) {
    if (byEmail.length > 1) return 'ambiguous'
    return byEmail[0] ?? null
  }

  const candidate = byWhatsapp[0]
  if (byEmail.length === 1 && byEmail[0] !== candidate) return 'ambiguous'
  if (byEmail.length > 1 && !byEmail.includes(candidate)) return 'ambiguous'
  return candidate
}

/**
 * Crea o completa el cliente de reseñas a partir de una cita. Nunca reemplaza
 * el nombre ni un contacto existente: solo rellena los datos que faltan.
 */
export function createAppointmentClientSync(
  store: ClientStore,
  options: ClientSyncOptions = {}
) {
  const now = options.now ?? (() => new Date())
  const generateId = options.generateId ?? randomUUID

  return {
    async sync(contact: AppointmentClientContact): Promise<ClientSyncResult> {
      const email = normalizeClientEmail(contact.email)
      const whatsapp = usableWhatsapp(contact.phone)
      if (!email && !whatsapp) return { outcome: 'skipped' }

      const clients = await store.listClients()
      const byEmail = uniqueIds(clients.filter((client) => matchesEmail(client, email)))
      const byWhatsapp = uniqueIds(clients.filter((client) => matchesWhatsapp(client, whatsapp)))
      const matchedId = resolveClientId(byEmail, byWhatsapp)
      if (matchedId === 'ambiguous') return { outcome: 'ambiguous' }

      const timestamp = now().toISOString()

      if (matchedId === null) {
        const name = clientNameFromAppointment(contact.name)
        if (name.length < 2) return { outcome: 'skipped' }

        const client: ReviewClient = {
          id: generateId(),
          name,
          email,
          whatsapp,
          createdAt: timestamp,
          updatedAt: timestamp
        }
        await store.saveClient(client)
        return { outcome: 'created', clientId: client.id }
      }

      const existing = clients.find((client) => client.id === matchedId)
      if (!existing) return { outcome: 'skipped' }

      const nextEmail = existing.email || email
      const nextWhatsapp = existing.whatsapp || whatsapp
      if (nextEmail === existing.email && nextWhatsapp === existing.whatsapp) {
        return { outcome: 'unchanged', clientId: existing.id }
      }

      const updated: ReviewClient = {
        ...existing,
        email: nextEmail,
        whatsapp: nextWhatsapp,
        updatedAt: timestamp
      }
      await store.saveClient(updated)
      return { outcome: 'updated', clientId: existing.id }
    }
  }
}
