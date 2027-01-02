import { useEffect, useRef, useState } from 'react'

const SEARCH_DELAY = 300

/** a round button that grows into a search pill, floating over the page */
export default function SearchPill({
  value,
  onSearch,
}: {
  value: string
  onSearch: (q: string) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const [text, setText] = useState(value)
  const [seen, setSeen] = useState(value)
  const input = useRef<HTMLInputElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const wantsFocus = useRef(false)
  // a search already in the url keeps the pill open
  const open = expanded || value !== ''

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

  // the input can only take focus once it's visible
  useEffect(() => {
    if (open && wantsFocus.current) {
      wantsFocus.current = false
      input.current?.focus()
    }
  }, [open])

  const close = () => {
    setExpanded(false)
    setText('')
    if (value) onSearch('')
  }

  const press = () => {
    if (!open) {
      wantsFocus.current = true
      setExpanded(true)
    } else if (text) {
      onSearch(text)
      input.current?.focus()
    } else {
      close()
    }
  }

  return (
    <form
      role="search"
      className="relative size-14"
      onSubmit={(event) => {
        event.preventDefault()
        onSearch(text)
      }}
      onBlur={(event) => {
        const leaving = !event.currentTarget.contains(event.relatedTarget)
        if (leaving && !text) setExpanded(false)
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return
        event.preventDefault()
        close()
        button.current?.focus()
      }}
    >
      <div
        className="search-pill absolute top-0 right-0 flex h-14 items-center overflow-hidden rounded-full bg-raised shadow-float"
        data-open={open}
        inert={!open}
      >
        <input
          ref={input}
          type="search"
          aria-label="Search company, title or location"
          placeholder="Search..."
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="w-full min-w-0 appearance-none bg-transparent pr-16 pl-6 text-lg placeholder:text-muted focus-visible:outline-none"
        />
      </div>
      <button
        ref={button}
        type="button"
        aria-label={open && !text ? 'Close search' : 'Search'}
        aria-expanded={open}
        // keep focus in the input, so the pill doesn't close under the click
        onMouseDown={(event) => open && event.preventDefault()}
        onClick={press}
        className="absolute top-1 right-1 flex size-12 items-center justify-center rounded-full bg-ink text-on-ink shadow-float transition-transform duration-150 ease-out-strong hover:bg-ink-hover active:scale-[0.97]"
      >
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4 4" />
        </svg>
      </button>
    </form>
  )
}
