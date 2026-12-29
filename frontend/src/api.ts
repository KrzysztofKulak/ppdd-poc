export type PatientRef = { initials: string; phoneLast4: string }
export type Booking = {
  id: string
  start: string
  status: 'pending' | 'confirmed'
  heldUntil: string | null
  patient: PatientRef
}
export type Calendar = { free: string[]; bookings: Booking[] }
export type Rule = {
  action: 'add' | 'remove'
  weekdays: number[]
  from: string
  to: string
  startDate: string
  weeks: number
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'Could not reach the server. Check your connection and try again.')
  }
  const data = response.status === 204 ? null : await response.json().catch(() => null)
  if (response.ok) return data as T
  if (response.status === 429) throw new ApiError(429, 'Too many attempts. Please wait a while and try again.')
  if (response.status >= 500) throw new ApiError(response.status, 'Something went wrong on our side. Please try again.')
  throw new ApiError(response.status, data?.message ?? 'The request was refused.')
}

const range = (from: string, to: string) => `?from=${from}&to=${to}`

export const api = {
  freeSlots: (id: string, from: string, to: string) =>
    call<{ free: string[] }>('GET', `/specialists/${id}/slots${range(from, to)}`),
  book: (body: {
    specialistId: string; start: string; name: string; email: string; phone: string; message: string; privacyVersion: string
  }) =>
    call<{ start: string; heldUntil: string }>('POST', '/bookings', body),
  me: () => call<{ specialistId: string }>('GET', '/me'),
  logIn: (login: string, password: string) => call<{ specialistId: string }>('POST', '/session', { login, password }),
  logOut: () => call<null>('DELETE', '/session'),
  calendar: (from: string, to: string) => call<Calendar>('GET', `/me/calendar${range(from, to)}`),
  confirm: (id: string) => call<{ status: string }>('POST', `/me/bookings/${id}/confirm`),
  patients: () => call<{ patients: PatientRef[] }>('GET', '/me/patients'),
  bookPatient: (start: string, patient: string) =>
    call<{ start: string; patient: PatientRef }>('POST', '/me/bookings', { start, patient }),
  changeAvailability: (rule: Rule) => call<{ changed: number }>('POST', '/me/availability', rule),
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.')
