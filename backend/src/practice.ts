import practice from '../../config/practice.json' with { type: 'json' }

export const TIMEZONE = practice.timezone
export const SLOT_MINUTES = practice.slotMinutes
export const PRACTICE_NAME = practice.name
export const PRIVACY_VERSION = practice.privacy.version
export const specialistName = (id: string) => practice.specialists.find((s) => s.id === id)?.name
export const specialistIds = practice.specialists.map((s) => s.id)
