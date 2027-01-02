import { useEffect, useRef } from 'react'
import { ALSO_SHOW, NO_FILTERS, SORTS, type Filters } from './filters.ts'
import {
  COUNTRIES,
  KINDS,
  ROLES,
  STATUSES,
  TERMS,
  VISIBLE_ROLES,
  termLabel,
} from './labels.ts'

type Option = { value: string; label: string }

const FACETS: {
  key: Exclude<keyof Filters, 'q' | 'show'>
  label: string
  options: Option[]
}[] = [
  {
    key: 'role',
    label: 'Role',
    options: [
      { value: '', label: 'Any' },
      ...VISIBLE_ROLES.map((value) => ({ value, label: ROLES[value] })),
    ],
  },
  {
    key: 'country',
    label: 'Country',
    options: [
      { value: '', label: 'Any' },
      ...Object.entries(COUNTRIES).map(([value, label]) => ({ value, label })),
    ],
  },
  {
    key: 'term',
    label: 'Term',
    options: [
      { value: '', label: 'Any' },
      ...TERMS.map((value) => ({
        value,
        label: value === 'fall_2027' ? 'Fall 2027 only' : termLabel(value),
      })),
    ],
  },
  {
    key: 'kind',
    label: 'Kind',
    options: [
      { value: '', label: 'Any' },
      { value: 'intern', label: KINDS.intern },
      { value: 'unknown', label: KINDS.unknown },
    ],
  },
  {
    key: 'status',
    label: 'Status',
    options: [
      { value: '', label: STATUSES.open },
      { value: 'closed', label: STATUSES.closed },
      { value: 'unlisted', label: STATUSES.unlisted },
      { value: 'any', label: 'Any' },
    ],
  },
  {
    key: 'sort',
    label: 'Sort',
    options: Object.entries(SORTS).map(([value, { label }]) => ({
      value,
      label,
    })),
  },
]

function Chip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean
  onClick: () => void
  children: string
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className="min-h-10 rounded-full bg-chip px-4 text-[15px] transition-transform duration-150 ease-out-strong hover:bg-line active:scale-[0.97] aria-pressed:bg-ink aria-pressed:text-on-ink pointer-coarse:min-h-11"
    >
      {children}
    </button>
  )
}

function Row({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div role="group" aria-label={label}>
      <div className="mb-2 text-[15px] text-muted">{label}</div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}

export default function FilterDialog({
  open,
  onClose,
  result,
  filters,
  onChange,
}: {
  open: boolean
  onClose: () => void
  result: string
  filters: Filters
  onChange: (patch: Partial<Filters>) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)

  // the native dialog traps focus, closes on escape and restores focus
  useEffect(() => {
    const element = dialog.current
    if (!element || element.open === open) return
    if (open) element.showModal()
    else element.close()
  }, [open])

  return (
    <dialog
      ref={dialog}
      id="filters"
      aria-labelledby="filters-title"
      onClose={onClose}
      // a click that lands on the dialog itself is on the backdrop
      onClick={(event) => event.target === dialog.current && onClose()}
      className="filter-dialog m-auto w-[min(40rem,calc(100%-2rem))] overflow-hidden rounded-3xl bg-raised text-ink shadow-float"
    >
      <div className="flex max-h-[85dvh] flex-col">
        <div className="flex items-center justify-between py-4 pr-4 pl-6">
          <h2
            id="filters-title"
            className="text-xl font-semibold tracking-tight"
          >
            Filters
          </h2>
          <button
            type="button"
            aria-label="Close filters"
            onClick={onClose}
            className="flex size-11 items-center justify-center rounded-full text-2xl text-muted hover:bg-chip hover:text-ink"
          >
            ×
          </button>
        </div>

        <div className="scroll-hint flex flex-col gap-6 overflow-y-auto overscroll-contain px-6 pt-1 pb-6">
          {FACETS.map((facet) => (
            <Row key={facet.key} label={facet.label}>
              {facet.options.map((option) => (
                <Chip
                  key={option.value}
                  pressed={filters[facet.key] === option.value}
                  onClick={() => onChange({ [facet.key]: option.value })}
                >
                  {option.label}
                </Chip>
              ))}
            </Row>
          ))}
          <Row label="Also show">
            {Object.entries(ALSO_SHOW).map(([value, label]) => {
              const on = filters.show.includes(value)
              return (
                <Chip
                  key={value}
                  pressed={on}
                  onClick={() =>
                    onChange({
                      show: on
                        ? filters.show.filter((item) => item !== value)
                        : [...filters.show, value],
                    })
                  }
                >
                  {label}
                </Chip>
              )
            })}
          </Row>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-line px-6 py-4">
          <button
            type="button"
            onClick={() => onChange(NO_FILTERS)}
            className="min-h-11 underline underline-offset-4"
          >
            Clear all
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-full bg-ink px-6 text-[15px] font-medium text-on-ink transition-transform duration-150 ease-out-strong hover:bg-ink-hover active:scale-[0.97]"
          >
            {result}
          </button>
        </div>
      </div>
    </dialog>
  )
}
