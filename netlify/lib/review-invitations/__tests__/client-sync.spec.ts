import { describe, expect, it } from 'vitest'
import type { ReviewClient } from '../../../../src/types/review-invitations'
import {
  canonicalWhatsapp,
  clientNameFromAppointment,
  createAppointmentClientSync
} from '../client-sync'
import { createMemoryClientStore } from '../store'

const fixedNow = () => new Date('2026-03-01T12:00:00.000Z')

function client(overrides: Partial<ReviewClient> = {}): ReviewClient {
  return {
    id: 'cliente-1',
    name: 'María López',
    email: '',
    whatsapp: '',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides
  }
}

describe('normalización de contactos', () => {
  it('normaliza el WhatsApp con código de país', () => {
    expect(canonicalWhatsapp('+52 55 1234 5678')).toBe('525512345678')
    expect(canonicalWhatsapp('55 1234 5678')).toBe('525512345678')
    expect(canonicalWhatsapp('')).toBe('')
  })

  it('recorta el nombre al límite del cliente', () => {
    expect(clientNameFromAppointment('  Ana  ')).toBe('Ana')
    expect(clientNameFromAppointment('a'.repeat(120))).toHaveLength(80)
  })
})

describe('sincronización de clientes desde citas', () => {
  it('crea el cliente cuando no existe', async () => {
    const store = createMemoryClientStore()
    const sync = createAppointmentClientSync(store, {
      now: fixedNow,
      generateId: () => 'nuevo'
    })

    const result = await sync.sync({
      name: ' Ana Ruiz ',
      email: 'ANA@Example.com ',
      phone: '55 1234 5678'
    })

    expect(result).toEqual({ outcome: 'created', clientId: 'nuevo' })
    expect(await store.getClient('nuevo')).toEqual({
      id: 'nuevo',
      name: 'Ana Ruiz',
      email: 'ana@example.com',
      whatsapp: '525512345678',
      createdAt: '2026-03-01T12:00:00.000Z',
      updatedAt: '2026-03-01T12:00:00.000Z'
    })
  })

  it('completa el WhatsApp cuando el correo ya existe y conserva el nombre', async () => {
    const existing = client({ id: 'ana', name: 'Nombre del panel', email: 'ana@example.com' })
    const store = createMemoryClientStore([existing])
    const sync = createAppointmentClientSync(store, { now: fixedNow })

    const result = await sync.sync({
      name: 'Otro nombre',
      email: 'ANA@example.com',
      phone: '+52 55 1234 5678'
    })

    expect(result).toEqual({ outcome: 'updated', clientId: 'ana' })
    expect(await store.getClient('ana')).toEqual({
      ...existing,
      whatsapp: '525512345678',
      updatedAt: '2026-03-01T12:00:00.000Z'
    })
  })

  it('completa el correo cuando solo coincide el WhatsApp', async () => {
    const existing = client({ id: 'ana', name: 'Ana', whatsapp: '525512345678' })
    const store = createMemoryClientStore([existing])
    const sync = createAppointmentClientSync(store, { now: fixedNow })

    const result = await sync.sync({
      name: 'Ana',
      email: 'ana@example.com',
      phone: '55 1234 5678'
    })

    expect(result).toEqual({ outcome: 'updated', clientId: 'ana' })
    expect(await store.getClient('ana')).toMatchObject({
      name: 'Ana',
      email: 'ana@example.com',
      whatsapp: '525512345678'
    })
  })

  it('no reemplaza un nombre ni un contacto ya registrado', async () => {
    const existing = client({
      id: 'ana',
      name: 'Nombre del panel',
      email: 'ana@example.com',
      whatsapp: '525500000000'
    })
    const store = createMemoryClientStore([existing])
    const sync = createAppointmentClientSync(store, { now: fixedNow })

    const result = await sync.sync({
      name: 'Nombre de la cita',
      email: 'ana@example.com',
      phone: '5512345678'
    })

    expect(result).toEqual({ outcome: 'unchanged', clientId: 'ana' })
    expect(await store.getClient('ana')).toEqual(existing)
  })

  it('no fusiona clientes distintos y no crea otro', async () => {
    const byEmail = client({ id: 'por-correo', email: 'ana@example.com' })
    const byWhatsapp = client({ id: 'por-whatsapp', whatsapp: '525512345678' })
    const store = createMemoryClientStore([byEmail, byWhatsapp])
    const sync = createAppointmentClientSync(store, { now: fixedNow })

    const result = await sync.sync({
      name: 'Ana',
      email: 'ana@example.com',
      phone: '5512345678'
    })

    expect(result).toEqual({ outcome: 'ambiguous' })
    expect(await store.listClients()).toHaveLength(2)
    expect(await store.getClient('por-correo')).toEqual(byEmail)
    expect(await store.getClient('por-whatsapp')).toEqual(byWhatsapp)
  })

  it('se salta la sincronización sin contactos utilizables', async () => {
    const store = createMemoryClientStore()
    const sync = createAppointmentClientSync(store, { now: fixedNow })

    expect(await sync.sync({ name: 'Ana', email: '', phone: '12' })).toEqual({
      outcome: 'skipped'
    })
    expect(await store.listClients()).toEqual([])
  })
})
