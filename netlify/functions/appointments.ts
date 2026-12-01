import { createCreateAppointmentHandler } from '../lib/appointments/handlers'
import {
  getAppointmentNotifier,
  getAppointmentStore,
  hasAppointmentDatabase
} from '../lib/appointments/runtime'
import { createAppointmentClientSync } from '../lib/review-invitations/client-sync'
import { getReviewClientStore } from '../lib/review-invitations/runtime'

export const config = { path: '/api/appointments' }

export default async function appointments(request: Request) {
  return createCreateAppointmentHandler({
    store: getAppointmentStore(),
    notifier: getAppointmentNotifier(),
    clientSync: createAppointmentClientSync(getReviewClientStore()),
    databaseConfigured: hasAppointmentDatabase()
  })(request)
}
