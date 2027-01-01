import { useId, useRef, useState } from 'react'
import type { Album } from '../domain/album'
import { decadesOf, filterAlbums, genreOptions, NO_FILTERS, type Filters } from '../domain/filter'
import { countLabel } from './CoversScreen'
import { Modal } from './Modal'

interface Props {
  filters: Filters
  /** Everything in the list being viewed, for the choices. */
  albums: Album[]
  /** The part of it that matches the search, for the count. */
  matches: Album[]
  onApply(f: Filters): void
  onClose(): void
}

const RATINGS = ['', '3', '3.5', '4', '4.5', '5']
const ratingLabel = (r: string) => (r === '' ? 'Any' : r === '5' ? '5' : `${r}+`)
const validYear = (year: string) => year === '' || /^\d{4}$/.test(year)

export function FilterPanel({ filters, albums, matches, onApply, onClose }: Props) {
  const [draft, setDraft] = useState(filters)
  const [checked, setChecked] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const id = useId()
  const change = (part: Partial<Filters>) => setDraft(d => ({ ...d, ...part }))

  const usable = { ...draft, from: validYear(draft.from) ? draft.from : '', to: validYear(draft.to) ? draft.to : '' }

  function apply() {
    setChecked(true)
    const bad = (['from', 'to'] as const).find(name => !validYear(draft[name]))
    if (bad) (form.current!.elements.namedItem(bad) as HTMLElement).focus()
    else onApply(draft)
  }

  const yearField = (name: 'from' | 'to', label: string) => {
    const bad = checked && !validYear(draft[name])
    return (
      <div className="field">
        <label htmlFor={`${id}-${name}`}>{label}</label>
        <input
          id={`${id}-${name}`}
          name={name}
          inputMode="numeric"
          maxLength={4}
          autoComplete="off"
          value={draft[name]}
          aria-invalid={bad || undefined}
          aria-describedby={bad ? `${id}-${name}-error` : undefined}
          onChange={e => change({ [name]: e.target.value.trim() })}
        />
        {bad && (
          <p className="error" id={`${id}-${name}-error`}>
            Use four digits, like 1977.
          </p>
        )}
      </div>
    )
  }

  return (
    <Modal title="Filter" onClose={onClose}>
      <form
        ref={form}
        noValidate
        onSubmit={event => {
          event.preventDefault()
          apply()
        }}
      >
        <fieldset>
          <legend>Genre</legend>
          <div className="chips">
            {genreOptions(albums, filters.genres).map(({ key, label, count }) => {
              const on = draft.genres.includes(key)
              return (
                <button
                  key={key}
                  type="button"
                  className="chip"
                  aria-pressed={on}
                  onClick={() => change({ genres: on ? draft.genres.filter(g => g !== key) : [...draft.genres, key] })}
                >
                  {label} {count}
                </button>
              )
            })}
          </div>
        </fieldset>
        <fieldset>
          <legend>Year</legend>
          <div className="years">
            {yearField('from', 'From')}
            {yearField('to', 'To')}
          </div>
          <div className="chips">
            {decadesOf(albums).map(decade => {
              const range = { from: String(decade), to: String(decade + 9) }
              const on = draft.from === range.from && draft.to === range.to
              return (
                <button
                  key={decade}
                  type="button"
                  className="chip"
                  aria-pressed={on}
                  onClick={() => change(on ? { from: '', to: '' } : range)}
                >
                  {decade}s
                </button>
              )
            })}
          </div>
        </fieldset>
        <fieldset>
          <legend>Rating</legend>
          <div className="chips">
            {RATINGS.map(rating => (
              <button
                key={rating}
                type="button"
                className="chip"
                aria-pressed={draft.rating === rating}
                onClick={() => change({ rating })}
              >
                {ratingLabel(rating)}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="actions">
          <button
            type="button"
            className="secondary"
            onClick={() => {
              setDraft(NO_FILTERS)
              setChecked(false)
            }}
          >
            Clear
          </button>
          <button type="submit" className="primary">
            Show {countLabel(filterAlbums(matches, usable).length)}
          </button>
        </div>
      </form>
    </Modal>
  )
}
