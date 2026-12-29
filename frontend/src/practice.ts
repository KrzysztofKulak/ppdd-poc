import practice from '../../config/practice.json'

export { practice }
export type Specialist = (typeof practice.specialists)[number]
export const findSpecialist = (id: string) => practice.specialists.find((s) => s.id === id)
