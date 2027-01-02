import type { Posting } from './api.ts'

const DAY = 24 * 60 * 60 * 1000

// whole class names, so tailwind can find them
const TINTS = [
  'bg-tint-1 text-mark-1',
  'bg-tint-2 text-mark-2',
  'bg-tint-3 text-mark-3',
  'bg-tint-4 text-mark-4',
  'bg-tint-5 text-mark-5',
  'bg-tint-6 text-mark-6',
  'bg-tint-7 text-mark-7',
  'bg-tint-8 text-mark-8',
]

/** the same company always gets the same colour */
export function tintFor(company: string): string {
  let hash = 0
  // a prime modulus spreads names across the tints; the low bits alone don't
  for (const char of company) hash = (hash * 31 + char.charCodeAt(0)) % 997
  return TINTS[hash % TINTS.length]
}

export function initials(company: string): string {
  const [first = '', second] = company.trim().split(/\s+/)
  return second ? first.charAt(0) + second.charAt(0) : first.slice(0, 2)
}

export function isNew(posting: Posting, now: number): boolean {
  const age = now - Date.parse(posting.first_seen_at)
  return !posting.is_baseline && age < DAY
}

export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
}

/** consecutive postings first seen on the same day share a heading */
export function groupByDay(postings: Posting[], now: number) {
  const groups: { label: string; postings: Posting[] }[] = []
  for (const posting of postings) {
    const label = isNew(posting, now) ? 'New' : shortDate(posting.first_seen_at)
    const last = groups.at(-1)
    if (last?.label === label) last.postings.push(posting)
    else groups.push({ label, postings: [posting] })
  }
  return groups
}

/** posting urls come from scraped lists, so only follow web links */
export function safeUrl(url: string): string | undefined {
  return /^https?:\/\//i.test(url) ? url : undefined
}
