/** The only two pieces of patient data the API may return. */
export function maskPatient(patient: { name: string; phone: string }) {
  const words = patient.name.trim().split(/\s+/)
  const ends = words.length > 1 ? [words[0]!, words.at(-1)!] : words
  return {
    initials: ends.map((word) => [...word][0]!.toLocaleUpperCase()).join(''),
    phoneLast4: patient.phone.replace(/\D/g, '').slice(-4),
  }
}

/** Reads a reference such as "JT 0812", also without the space or in lower case. */
export function parsePatientRef(text: string) {
  const match = /^\s*(\S{1,2})\s*(\d{4})\s*$/u.exec(text)
  return match && { initials: match[1]!.toLocaleUpperCase(), phoneLast4: match[2]! }
}
