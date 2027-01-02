export const ROLES = {
  general_software: 'General SWE',
  full_stack: 'Full stack',
  frontend: 'Frontend',
  backend: 'Backend',
  mobile: 'Mobile',
  ml_ai: 'ML / AI',
  data: 'Data',
  infra: 'Infra',
  security: 'Security',
  embedded: 'Embedded',
  other: 'Other',
  hardware: 'Hardware',
  quant: 'Quant',
  product: 'Product',
} as const

export type Role = keyof typeof ROLES

/** role types the api leaves out until they're asked for */
export const HIDDEN_ROLES: Role[] = ['hardware', 'quant', 'product']
export const VISIBLE_ROLES = (Object.keys(ROLES) as Role[]).filter(
  (role) => !HIDDEN_ROLES.includes(role),
)

export const KINDS = {
  intern: 'Intern',
  unknown: 'Unknown',
  new_grad: 'New grad',
} as const

export const COUNTRIES = { CA: 'Canada', US: 'US', unknown: 'Unknown' } as const

export const STATUSES = {
  open: 'Open',
  closed: 'Closed',
  unlisted: 'Unlisted',
} as const

export const TERMS = [
  'fall_2027',
  'summer_2027',
  'spring_2027',
  'winter_2027',
  'fall_unknown',
  'fall_2026',
  'summer_2026',
]

/** "fall_2027" -> "Fall 2027", "fall_unknown" -> "Fall, year unknown" */
export function termLabel(term: string): string {
  const [season, year] = term.split('_')
  const name = season.charAt(0).toUpperCase() + season.slice(1)
  return year === 'unknown' ? `${name}, year unknown` : `${name} ${year}`
}
