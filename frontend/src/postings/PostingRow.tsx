import { useId, useState } from 'react'
import type { Posting } from './api.ts'
import { initials, safeUrl, shortDate, tintFor } from './format.ts'
import { KINDS, ROLES, STATUSES, termLabel } from './labels.ts'

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[15px] text-muted">{label}</dt>
      <dd className="mt-0.5">{value}</dd>
    </div>
  )
}

export default function PostingRow({ posting }: { posting: Posting }) {
  const [open, setOpen] = useState(false)
  const detailId = useId()
  const [firstPlace, ...otherPlaces] = posting.locations
  const url = safeUrl(posting.url)

  return (
    <article className="border-b border-line">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={detailId}
        onClick={() => setOpen(!open)}
        className="group flex w-full items-center gap-6 py-6 text-left"
      >
        <span
          aria-hidden="true"
          className={`flex size-12 shrink-0 items-center justify-center rounded-[10px] text-[15px] font-semibold ${tintFor(posting.company)}`}
        >
          {initials(posting.company)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium decoration-1 underline-offset-[5px] group-hover:underline">
            {posting.company}
          </span>
          <span className="mt-0.5 block text-[15px] text-muted">
            {posting.title}
          </span>
        </span>
        <span className="max-w-[34%] text-right text-[15px] text-muted">
          {firstPlace && (
            <span className="block">
              {firstPlace}
              {otherPlaces.length > 0 && ` +${otherPlaces.length}`}
            </span>
          )}
          {posting.needs_clearance && (
            <span className="mt-0.5 block text-flag">Clearance</span>
          )}
          {posting.status !== 'open' && (
            <span className="mt-0.5 block">{STATUSES[posting.status]}</span>
          )}
        </span>
      </button>

      <div id={detailId} hidden={!open} className="pt-4 pb-12 sm:pl-18">
        <dl className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-x-8 gap-y-7">
          <Detail
            label="Role"
            value={posting.role_types.map((role) => ROLES[role]).join(', ')}
          />
          <Detail
            label="Term"
            value={posting.terms.map(termLabel).join(', ') || 'Not listed'}
          />
          <Detail label="Kind" value={KINDS[posting.kind]} />
          <Detail
            label="Location"
            value={posting.locations.join('; ') || 'Not listed'}
          />
          <Detail label="First seen" value={shortDate(posting.first_seen_at)} />
          <Detail
            label="Listed on"
            value={`${posting.source_count} ${posting.source_count === 1 ? 'source' : 'sources'}`}
          />
        </dl>
        {url && (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-9 inline-flex min-h-11 items-center rounded-full bg-ink px-[22px] text-[15px] font-medium text-on-ink hover:bg-ink-hover"
          >
            Open posting
          </a>
        )}
      </div>
    </article>
  )
}
