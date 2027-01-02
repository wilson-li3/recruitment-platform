import { useState } from 'react'
import { usePostings, type Posting } from './api.ts'
import FilterDialog from './FilterDialog.tsx'
import {
  ALSO_SHOW,
  NO_FILTERS,
  countActive,
  useFilters,
  type Filters,
} from './filters.ts'
import { groupByDay } from './format.ts'
import PostingRow from './PostingRow.tsx'
import SearchPill from './SearchPill.tsx'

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
  const [filtersOpen, setFiltersOpen] = useState(false)
  const query = usePostings(filters)
  const [search] = useState(
    () => (q: string) => setFilters({ q }, { replace: true }),
  )

  const postings = query.data?.pages.flatMap((page) => page.items) ?? []
  const total = query.data?.pages.at(-1)?.total ?? 0
  const active = countActive(filters)
  const filtered = active > 0 || filters.q !== ''
  const count = `${total.toLocaleString('en-US')} ${total === 1 ? 'posting' : 'postings'}`

  return (
    <div className="group/page mx-auto max-w-[888px] px-6 pt-18 pb-28">
      {/* on a phone the open search pill takes the title's place */}
      <h1 className="flex h-14 items-center text-xl font-semibold tracking-tight max-sm:group-has-data-[open=true]/page:invisible">
        Postings
      </h1>
      {/* floats over the page and stays in reach while scrolling */}
      <div className="sticky top-4 z-10 -mt-14 ml-auto flex w-fit gap-3">
        <SearchPill value={filters.q} onSearch={search} />
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={filtersOpen}
          aria-controls="filters"
          onClick={() => setFiltersOpen(true)}
          className="flex h-14 items-center gap-2 rounded-full bg-raised px-6 shadow-float transition-transform duration-150 ease-out-strong active:scale-[0.97]"
        >
          Filter
          {active > 0 && (
            <span className="flex size-6 items-center justify-center rounded-full bg-ink text-[13px] text-on-ink">
              {active}
            </span>
          )}
        </button>
      </div>
      <FilterDialog
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        result={
          query.isPlaceholderData || !query.data ? 'Done' : `Show ${count}`
        }
        filters={filters}
        onChange={(patch) => setFilters(patch)}
      />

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
