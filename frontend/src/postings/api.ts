import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'
import { apiParams, type Filters } from './filters.ts'
import type { Role } from './labels.ts'

export type Posting = {
  id: number
  company: string
  title: string
  url: string
  locations: string[]
  terms: string[]
  kind: 'intern' | 'new_grad' | 'unknown'
  role_types: Role[]
  needs_clearance: boolean
  status: 'open' | 'closed' | 'unlisted'
  first_seen_at: string
  is_baseline: boolean
  source_count: number
}

export type PostingPage = { items: Posting[]; total: number }

export const PAGE_SIZE = 100

export function usePostings(filters: Filters) {
  const params = apiParams(filters).toString()
  return useInfiniteQuery({
    queryKey: ['postings', params],
    queryFn: async ({ pageParam, signal }): Promise<PostingPage> => {
      const query = new URLSearchParams(params)
      query.set('limit', String(PAGE_SIZE))
      query.set('offset', String(pageParam))
      const response = await fetch(`/api/postings?${query}`, { signal })
      if (!response.ok) throw new Error(`postings failed: ${response.status}`)
      return response.json()
    },
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((sum, page) => sum + page.items.length, 0)
      return last.items.length && loaded < last.total ? loaded : undefined
    },
    // keep the old rows on screen while a filter change loads
    placeholderData: keepPreviousData,
  })
}
