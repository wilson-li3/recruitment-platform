import { useEffect, useState } from 'react'
import { usePostings, type Posting } from './api.ts'
import FilterPanel from './FilterPanel.tsx'
import {
  ALSO_SHOW,
  NO_FILTERS,
  countActive,
  useFilters,
  type Filters,
} from './filters.ts'
import { groupByDay } from './format.ts'
import PostingRow from './PostingRow.tsx'

const SEARCH_DELAY = 300
const WORD = 'min-h-11 text-muted hover:text-ink'
const LINK = 'underline underline-offset-4'

function hiddenSentence(show: string[]) {
  const hidden = Object.entries(ALSO_SHOW)
    .filter(([value]) => !show.includes(value))
    .map(([value, label]) =>
      value === 'new_grad' ? 'new grad' : label.toLowerCase(),
    )
  if (!hidden.length) return ''
  const list = new Intl.ListFormat('en-US')
    .format(hidden)
    .replace(', and', ' and')
  return `${list.charAt(0).toUpperCase()}${list.slice(1)} roles are hidden.`
}

function SearchBox({
  value,
  onSearch,
}: {
  value: string
  onSearch: (q: string) => void
}) {
  const [text, setText] = useState(value)
  const [seen, setSeen] = useState(value)
  // the url changed underneath us (back button, clear all)
  if (value !== seen) {
    setSeen(value)
    setText(value)
  }

  useEffect(() => {
    if (text === value) return
    const timer = setTimeout(() => onSearch(text), SEARCH_DELAY)
    return () => clearTimeout(timer)
  }, [text, value, onSearch])

  return (
    <div className="mt-10">
      <label htmlFor="q" className="block text-[15px] text-muted">
        Company, title or location
      </label>
      <input
        id="q"
        type="search"
        autoFocus
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="h-14 w-full border-b border-ink bg-transparent text-2xl"
      />
    </div>
  )
}

function Results({
  postings,
  filters,
}: {
  postings: Posting[]
  filters: Filters
}) {
  const [now] = useState(() => Date.now())
  // day headings only make sense when the order follows first seen
  const byDay = ['', 'newest', 'oldest'].includes(filters.sort)
  const groups = byDay ? groupByDay(postings, now) : [{ label: '', postings }]

  return groups.map((group) => (
    <section key={group.postings[0].id} className="flex flex-wrap">
      {group.label && (
        <h2 className="basis-34 pt-9 text-muted">{group.label}</h2>
      )}
      <div className="min-w-0 flex-[1_1_320px]">
        {group.postings.map((posting) => (
          <PostingRow key={posting.id} posting={posting} />
        ))}
      </div>
    </section>
  ))
}

export default function PostingsPage() {
  const [filters, setFilters] = useFilters()
  const [searchOpen, setSearchOpen] = useState(filters.q !== '')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const query = usePostings(filters)
  const [search] = useState(
    () => (q: string) => setFilters({ q }, { replace: true }),
  )

  const postings = query.data?.pages.flatMap((page) => page.items) ?? []
  const total = query.data?.pages.at(-1)?.total ?? 0
  const active = countActive(filters)
  const filtered = active > 0 || filters.q !== ''
  const showSearch = searchOpen || filters.q !== ''

  const toggleSearch = () => {
    if (showSearch && filters.q) setFilters({ q: '' })
    setSearchOpen(!showSearch)
  }

  return (
    <div className="mx-auto max-w-[888px] px-6 pt-18 pb-28">
      <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
        <h1 className="text-xl font-semibold tracking-tight">Postings</h1>
        <nav aria-label="Tools" className="flex gap-8">
          <button
            type="button"
            className={WORD}
            aria-expanded={showSearch}
            onClick={toggleSearch}
          >
            Search
          </button>
          <button
            type="button"
            className={WORD}
            aria-expanded={filtersOpen}
            aria-controls="filters"
            onClick={() => setFiltersOpen(!filtersOpen)}
          >
            {active ? `Filter (${active})` : 'Filter'}
          </button>
        </nav>
      </header>

      {showSearch && <SearchBox value={filters.q} onSearch={search} />}
      {filtersOpen && (
        <FilterPanel
          filters={filters}
          onChange={(patch) => setFilters(patch)}
        />
      )}

      {query.data && total > 0 && (
        <p role="status" className="mt-18 text-xl leading-relaxed text-pretty">
          {total.toLocaleString('en-US')} {total === 1 ? 'posting' : 'postings'}
          . {!filters.sort && !filters.term && 'Fall 2027 comes first. '}
          {hiddenSentence(filters.show)}
        </p>
      )}

      <main
        aria-busy={query.isPending || query.isPlaceholderData}
        className={`mt-20 flex flex-col gap-14 ${query.isPlaceholderData ? 'opacity-60' : ''}`}
      >
        {query.isPending && (
          <p role="status" className="text-muted">
            Loading postings…
          </p>
        )}

        {query.isError && !query.data && (
          <p role="alert" className="text-muted">
            Couldn’t load postings. Check that the API is running.{' '}
            <button
              type="button"
              className={`text-ink ${LINK}`}
              onClick={() => query.refetch()}
            >
              Try again
            </button>
          </p>
        )}

        {query.data && total === 0 && filtered && (
          <p className="text-muted">
            Nothing matches.{' '}
            <button
              type="button"
              className={`text-ink ${LINK}`}
              onClick={() => setFilters(NO_FILTERS)}
            >
              Clear search and filters
            </button>
          </p>
        )}

        {query.data && total === 0 && !filtered && (
          <p className="text-muted">
            No postings yet. Nothing has been imported.
          </p>
        )}

        <Results postings={postings} filters={filters} />

        {query.hasNextPage && (
          <div className="text-center">
            {query.isFetchNextPageError && (
              <p role="alert" className="mb-2 text-muted">
                Couldn’t load more.
              </p>
            )}
            <button
              type="button"
              className={`min-h-11 ${LINK}`}
              disabled={query.isFetchingNextPage}
              onClick={() => query.fetchNextPage()}
            >
              {query.isFetchingNextPage ? 'Loading…' : 'Load more'}
            </button>
          </div>
        )}
      </main>
    </div>
  )
}
