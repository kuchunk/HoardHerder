import { useId, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { FIELDS, type Album, type AlbumFields } from '../domain/album'
import { findDuplicate, validateAlbum, type FormErrors } from '../domain/validate'
import { Modal } from './Modal'

interface Props {
  initial?: Album
  albums: Album[]
  /** Given when the form is for the wish list. */
  wishes?: Album[]
  onSave(f: AlbumFields): Promise<void>
  onOpenExisting(a: Album): void
  onCancel(): void
}

const RATINGS = Array.from({ length: 11 }, (_, i) => String(i / 2))

export function AlbumForm({ initial, albums, wishes, onSave, onOpenExisting, onCancel }: Props) {
  const start = useMemo(() => Object.fromEntries(FIELDS.map(f => [f, initial?.[f] ?? ''])) as AlbumFields, [initial])
  const [fields, setFields] = useState(start)
  const [errors, setErrors] = useState<FormErrors>({})
  const [duplicate, setDuplicate] = useState<Album>()
  const [state, setState] = useState<'editing' | 'saving' | 'failed' | 'discard'>('editing')
  const form = useRef<HTMLFormElement>(null)
  const id = useId()
  const genres = useMemo(() => [...new Set([...albums, ...(wishes ?? [])].map(a => a.genre).filter(Boolean))].sort(), [albums, wishes])

  const close = () => (FIELDS.some(f => fields[f] !== start[f]) ? setState('discard') : onCancel())

  async function submit() {
    const trimmed = Object.fromEntries(FIELDS.map(f => [f, fields[f].trim()])) as AlbumFields
    const found = validateAlbum(trimmed)
    const same = findDuplicate([...albums, ...(wishes ?? [])], trimmed, initial?.id)
    setErrors(found)
    setDuplicate(same)
    const firstBad = FIELDS.find(f => found[f])
    if (firstBad) (form.current!.elements.namedItem(firstBad) as HTMLElement).focus()
    if (firstBad || same) return
    setState('saving')
    try {
      await onSave(trimmed)
    } catch {
      setState('failed')
    }
  }

  /** Everything an input needs to be labelled, controlled and linked to its message. */
  const bind = (name: keyof AlbumFields) => ({
    id: `${id}-${name}`,
    name,
    value: fields[name],
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${id}-${name}-error` : undefined,
    onChange: (e: { target: { value: string } }) => {
      setFields(f => ({ ...f, [name]: e.target.value }))
      setDuplicate(undefined)
    },
  })
  const wrap = (name: keyof AlbumFields, label: string, control: ReactNode) => (
    <div className="field">
      <label htmlFor={`${id}-${name}`}>{label}</label>
      {control}
      {errors[name] && (
        <p className="error" id={`${id}-${name}-error`}>
          {errors[name]}
        </p>
      )}
    </div>
  )
  const input = (name: keyof AlbumFields, label: string, props: ComponentProps<'input'> = {}) =>
    wrap(name, label, <input autoComplete="off" autoCorrect="off" spellCheck={false} {...props} {...bind(name)} />)

  const ratings = fields.rating && !RATINGS.includes(fields.rating) ? [fields.rating, ...RATINGS] : RATINGS

  return (
    <Modal title={initial ? 'Edit album' : wishes ? 'Add to wish list' : 'Add album'} onClose={close}>
      <form
        ref={form}
        noValidate
        onSubmit={event => {
          event.preventDefault()
          void submit()
        }}
      >
        {input('artist', 'Artist', { autoCapitalize: 'words' })}
        {input('title', 'Album title', { autoCapitalize: 'words' })}
        {input('year', 'Year', { inputMode: 'numeric', maxLength: 4 })}
        {input('genre', 'Genre', { list: `${id}-genres`, autoCapitalize: 'none' })}
        <datalist id={`${id}-genres`}>
          {genres.map(genre => (
            <option key={genre} value={genre} />
          ))}
        </datalist>
        {wrap(
          'rating',
          'Rating',
          <select {...bind('rating')}>
            <option value="">Not rated</option>
            {ratings.map(r => (
              <option key={r}>{r}</option>
            ))}
          </select>,
        )}
        {input('image', 'Cover link', { type: 'url', inputMode: 'url', autoCapitalize: 'none' })}
        {wrap('notes', 'Notes', <textarea rows={3} {...bind('notes')} />)}

        {duplicate && (
          <div className="warning" role="alert">
            <p>{wishes?.includes(duplicate) ? 'This album is already on your wish list' : 'You already have this album'}</p>
            <button type="button" className="secondary" onClick={() => onOpenExisting(duplicate)}>
              Open it
            </button>
          </div>
        )}
        {state === 'failed' && (
          <p className="error" role="alert">
            Couldn't save. Your changes are still here.
          </p>
        )}
        {state === 'discard' ? (
          <div role="group" aria-label="Confirm discard">
            <p>Discard your changes?</p>
            <div className="actions">
              <button type="button" className="danger" onClick={onCancel}>
                Discard changes
              </button>
              <button type="button" className="primary" autoFocus onClick={() => setState('editing')}>
                Keep editing
              </button>
            </div>
          </div>
        ) : (
          <div className="actions">
            <button type="button" className="secondary" onClick={close}>
              Cancel
            </button>
            <button type="submit" className="primary" disabled={state === 'saving'}>
              Save
            </button>
          </div>
        )}
      </form>
    </Modal>
  )
}
