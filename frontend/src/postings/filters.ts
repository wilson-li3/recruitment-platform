import { useSyncExternalStore } from 'react'
import {
  COUNTRIES,
  HIDDEN_ROLES,
  KINDS,
  STATUSES,
  TERMS,
  VISIBLE_ROLES,
} from './labels.ts'

export const SORTS = {
  '': { label: 'Default', sort: null, order: null },
  newest: { label: 'Newest', sort: 'first_seen', order: 'desc' },
  oldest: { label: 'Oldest', sort: 'first_seen', order: 'asc' },
  posted: { label: 'Recently posted', sort: 'posted', order: 'desc' },
  company: { label: 'Company A–Z', sort: 'company', order: 'asc' },
  role: { label: 'Role A–Z', sort: 'role_type', order: 'asc' },
} as const

export const ALSO_SHOW = {
  new_grad: 'New grad',
  hardware: 'Hardware',
  quant: 'Quant',
  product: 'Product',
} as const

export type Filters = {
  q: string
  role: string
  country: string
  term: string
  kind: string
  status: string
  sort: keyof typeof SORTS
  show: string[]
}

export const NO_FILTERS: Filters = {
  q: '',
  role: '',
  country: '',
  term: '',
  kind: '',
  status: '',
  sort: '',
  show: [],
}

export function parseFilters(search: string): Filters {
  const params = new URLSearchParams(search)
  const one = (key: string, allowed: readonly string[]) => {
    const value = params.get(key) ?? ''
    return allowed.includes(value) ? value : ''
  }
  return {
    q: params.get('q') ?? '',
    role: one('role', VISIBLE_ROLES),
    country: one('country', Object.keys(COUNTRIES)),
    term: one('term', TERMS),
    kind: one('kind', ['intern', 'unknown'] satisfies (keyof typeof KINDS)[]),
    status: one('status', [...Object.keys(STATUSES), 'any']),
    sort: one('sort', Object.keys(SORTS)) as Filters['sort'],
    show: params.getAll('show').filter((value) => value in ALSO_SHOW),
  }
}

export function toSearch(filters: Filters): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    for (const item of [value].flat()) if (item) params.append(key, item)
  }
  return params.size ? `?${params}` : ''
}

/** the query string for GET /api/postings */
export function apiParams(filters: Filters): URLSearchParams {
  const params = new URLSearchParams()
  const q = filters.q.trim()
  if (q) params.set('q', q)

  // "also show" adds to the default view, but naming any role or kind replaces
  // the api's default, so the usual ones have to be listed alongside
  const extraRoles = HIDDEN_ROLES.filter((role) => filters.show.includes(role))
  let roles: string[] = filters.role ? [filters.role] : []
  if (extraRoles.length) {
    roles = [...(filters.role ? roles : VISIBLE_ROLES), ...extraRoles]
  }
  roles.forEach((role) => params.append('role_type', role))

  let kinds: string[] = filters.kind ? [filters.kind] : []
  if (filters.show.includes('new_grad')) {
    kinds = [...(filters.kind ? kinds : ['intern', 'unknown']), 'new_grad']
  }
  kinds.forEach((kind) => params.append('kind', kind))

  if (filters.term) params.set('term', filters.term)
  if (filters.country) params.set('country', filters.country)
  const statuses =
    filters.status === 'any' ? Object.keys(STATUSES) : [filters.status]
  statuses.forEach((status) => status && params.append('status', status))

  const { sort, order } = SORTS[filters.sort]
  if (sort) {
    params.set('sort', sort)
    params.set('order', order)
  }
  return params
}

/** how many filter choices differ from the default (search and sort aside) */
export function countActive({
  role,
  country,
  term,
  kind,
  status,
  show,
}: Filters) {
  return (
    [role, country, term, kind, status].filter(Boolean).length + show.length
  )
}

const CHANGED = 'filterschange'

function subscribe(onChange: () => void) {
  window.addEventListener('popstate', onChange)
  window.addEventListener(CHANGED, onChange)
  return () => {
    window.removeEventListener('popstate', onChange)
    window.removeEventListener(CHANGED, onChange)
  }
}

/** filters live in the url, so they survive reload and the back button */
export function useFilters() {
  const search = useSyncExternalStore(subscribe, () => window.location.search)
  const setFilters = (patch: Partial<Filters>, { replace = false } = {}) => {
    const next = { ...parseFilters(window.location.search), ...patch }
    const url = window.location.pathname + toSearch(next)
    window.history[replace ? 'replaceState' : 'pushState'](null, '', url)
    window.dispatchEvent(new Event(CHANGED))
  }
  return [parseFilters(search), setFilters] as const
}
