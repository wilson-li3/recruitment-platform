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

function Word({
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
      className="min-h-11 text-muted decoration-1 underline-offset-[7px] hover:text-ink aria-pressed:text-ink aria-pressed:underline"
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
    <div
      role="group"
      aria-label={label}
      className="flex flex-wrap items-baseline"
    >
      <div className="basis-34 text-[15px] text-muted">{label}</div>
      <div className="flex flex-[1_1_320px] flex-wrap gap-x-6">{children}</div>
    </div>
  )
}

export default function FilterPanel({
  filters,
  onChange,
}: {
  filters: Filters
  onChange: (patch: Partial<Filters>) => void
}) {
  return (
    <section
      id="filters"
      aria-label="Filters"
      className="mt-12 flex flex-col gap-3"
    >
      {FACETS.map((facet) => (
        <Row key={facet.key} label={facet.label}>
          {facet.options.map((option) => (
            <Word
              key={option.value}
              pressed={filters[facet.key] === option.value}
              onClick={() => onChange({ [facet.key]: option.value })}
            >
              {option.label}
            </Word>
          ))}
        </Row>
      ))}
      <Row label="Also show">
        {Object.entries(ALSO_SHOW).map(([value, label]) => {
          const on = filters.show.includes(value)
          return (
            <Word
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
            </Word>
          )
        })}
      </Row>
      <button
        type="button"
        onClick={() => onChange(NO_FILTERS)}
        className="min-h-11 self-start underline underline-offset-4"
      >
        Clear all
      </button>
    </section>
  )
}
