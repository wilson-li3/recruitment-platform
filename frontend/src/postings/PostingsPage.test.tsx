import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import type { Posting } from './api.ts'
import PostingsPage from './PostingsPage.tsx'

const posting = (patch: Partial<Posting> = {}): Posting => ({
  id: 1,
  company: 'Quill Labs',
  title: 'Software Engineer Intern',
  url: 'https://example.com/jobs/1',
  locations: ['Toronto, ON', 'Ottawa, ON'],
  terms: ['fall_unknown'],
  kind: 'intern',
  role_types: ['backend', 'infra'],
  needs_clearance: false,
  status: 'open',
  first_seen_at: '2027-01-05T12:00:00Z',
  is_baseline: true,
  source_count: 2,
  ...patch,
})

function renderPage(items: Posting[] = [posting()], total = items.length) {
  const fetch = vi.fn(async (_url: string) => Response.json({ items, total }))
  vi.stubGlobal('fetch', fetch)
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <PostingsPage />
    </QueryClientProvider>,
  )
  const lastParams = () =>
    new URL(fetch.mock.lastCall![0], 'http://test').searchParams
  return { fetch, lastParams }
}

const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }))

const choose = (group: string, name: string) =>
  fireEvent.click(
    within(screen.getByRole('group', { name: group })).getByRole('button', {
      name,
    }),
  )

beforeEach(() => window.history.replaceState(null, '', '/'))

test('shows a row, and the rest once it is opened', async () => {
  renderPage()
  const row = await screen.findByRole('button', { name: /Quill Labs/ })
  expect(row).toHaveTextContent('Software Engineer Intern')
  expect(row).toHaveTextContent('Toronto, ON +1')
  expect(screen.queryByRole('link', { name: 'Open posting' })).toBeNull()

  fireEvent.click(row)
  expect(screen.getByText('Backend, Infra')).toBeVisible()
  expect(
    within(row.closest('article')!).getByText('Fall, year unknown'),
  ).toBeVisible()
  expect(screen.getByText('2 sources')).toBeVisible()
  const link = screen.getByRole('link', { name: 'Open posting' })
  expect(link).toHaveAttribute('target', '_blank')
  expect(link).toHaveAttribute('rel', 'noopener noreferrer')
})

test('does not link to anything but a web address', async () => {
  renderPage([posting({ url: 'javascript:alert(1)' })])
  fireEvent.click(await screen.findByRole('button', { name: /Quill Labs/ }))
  expect(screen.queryByRole('link')).toBeNull()
})

test('flags clearance only when it is needed', async () => {
  renderPage([posting({ needs_clearance: true })])
  expect(await screen.findByText('Clearance')).toBeInTheDocument()
})

test('labels recent postings that were not in the first import', async () => {
  renderPage([
    posting({ is_baseline: false, first_seen_at: new Date().toISOString() }),
  ])
  expect(
    await screen.findByRole('heading', { name: 'New' }),
  ).toBeInTheDocument()
})

test('says what is hidden and can add it back', async () => {
  const { lastParams } = renderPage()
  expect(
    await screen.findByText(
      /New grad, hardware, quant and product roles are hidden/,
    ),
  ).toBeInTheDocument()

  click(/^Filter/)
  choose('Also show', 'Hardware')
  await waitFor(() =>
    expect(lastParams().getAll('role_type')).toContain('hardware'),
  )
  expect(lastParams().getAll('role_type')).toContain('backend')
  expect(lastParams().getAll('role_type')).not.toContain('quant')

  choose('Also show', 'New grad')
  await waitFor(() =>
    expect(lastParams().getAll('kind')).toEqual([
      'intern',
      'unknown',
      'new_grad',
    ]),
  )
})

test('keeps filters and sort in the url through back and clear all', async () => {
  const { lastParams } = renderPage()
  await screen.findByRole('button', { name: /Quill Labs/ })

  click(/^Filter/)
  choose('Term', 'Fall 2027 only')
  choose('Sort', 'Company A–Z')
  expect(window.location.search).toBe('?term=fall_2027&sort=company')
  await waitFor(() => expect(lastParams().get('sort')).toBe('company'))
  expect(lastParams().get('term')).toBe('fall_2027')

  window.history.back()
  await waitFor(() => expect(window.location.search).toBe('?term=fall_2027'))

  click('Clear all')
  expect(window.location.search).toBe('')
})

test('reads filters from the url on load', async () => {
  window.history.replaceState(null, '', '/?q=lab&role=backend&status=any')
  const { lastParams } = renderPage()
  expect(screen.getByRole('searchbox')).toHaveValue('lab')
  await waitFor(() => expect(lastParams().get('q')).toBe('lab'))
  expect(lastParams().getAll('role_type')).toEqual(['backend'])
  expect(lastParams().getAll('status')).toEqual(['open', 'closed', 'unlisted'])
})

test('waits for typing to stop before searching', async () => {
  const { fetch, lastParams } = renderPage()
  await screen.findByRole('button', { name: /Quill Labs/ })
  click('Search')
  for (const value of ['d', 'da', 'data']) {
    fireEvent.change(screen.getByRole('searchbox'), { target: { value } })
  }
  await waitFor(() => expect(lastParams().get('q')).toBe('data'))
  expect(fetch).toHaveBeenCalledTimes(2)
})

test('loads 100 at a time with a total', async () => {
  const { lastParams } = renderPage([posting()], 250)
  expect(await screen.findByText(/^250 postings\./)).toBeInTheDocument()
  expect(lastParams().get('limit')).toBe('100')
  click('Load more')
  await waitFor(() => expect(lastParams().get('offset')).toBe('1'))
})

test('shows a loading state', () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise(() => {})),
  )
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PostingsPage />
    </QueryClientProvider>,
  )
  expect(screen.getByText('Loading postings…')).toBeInTheDocument()
})

test('shows an empty state before anything is imported', async () => {
  renderPage([])
  expect(await screen.findByText(/No postings yet/)).toBeInTheDocument()
})

test('shows a no match state that can be cleared', async () => {
  window.history.replaceState(null, '', '/?q=zzz')
  renderPage([])
  expect(await screen.findByText(/Nothing matches/)).toBeInTheDocument()
  click('Clear search and filters')
  expect(window.location.search).toBe('')
})

test('shows an error state with a retry', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(null, { status: 500 })),
  )
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <PostingsPage />
    </QueryClientProvider>,
  )
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Couldn’t load postings',
  )
  expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
})

test('opens search from its button, and escape closes and clears it', async () => {
  const { lastParams } = renderPage()
  await screen.findByRole('button', { name: /Quill Labs/ })
  expect(screen.getByRole('button', { name: 'Search' })).toHaveAttribute(
    'aria-expanded',
    'false',
  )

  click('Search')
  const input = screen.getByRole('searchbox')
  expect(input).toHaveFocus()
  fireEvent.change(input, { target: { value: 'data' } })
  await waitFor(() => expect(lastParams().get('q')).toBe('data'))

  fireEvent.keyDown(input, { key: 'Escape' })
  expect(window.location.search).toBe('')
  expect(input).toHaveValue('')
  expect(screen.getByRole('button', { name: 'Search' })).toHaveFocus()
})

test('shows filters in a dialog that can be closed', async () => {
  renderPage()
  await screen.findByRole('button', { name: /Quill Labs/ })
  expect(screen.queryByRole('dialog')).toBeNull()

  click(/^Filter/)
  expect(screen.getByRole('dialog', { name: 'Filters' })).toBeInTheDocument()
  click('Show 1 posting')
  expect(screen.queryByRole('dialog')).toBeNull()
})
