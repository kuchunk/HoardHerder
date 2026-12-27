import { useState } from 'react'
import type { Album } from '../domain/album'
import type { Store } from '../storage/store'
import { Cover } from './Cover'
import { Modal } from './Modal'

interface Props {
  album: Album
  store: Store
  revision: number
  onEdit(): void
  onDelete(): Promise<void>
  onClose(): void
}

/** A search, because the collection holds no video addresses. */
function youtubeSearch(album: Album): string {
  return `https://www.youtube.com/results?${new URLSearchParams({ search_query: `${album.artist} ${album.title}` })}`
}

export function AlbumDetails({ album, store, revision, onEdit, onDelete, onClose }: Props) {
  const [step, setStep] = useState<'view' | 'confirm' | 'deleting' | 'failed'>('view')
  const rows = [
    ['Artist', album.artist],
    ['Year', album.year],
    ['Genre', album.genre],
    ['Rating', album.rating && `${album.rating} out of 5`],
    ['Notes', album.notes],
    ['Cover link', album.image],
  ].filter(([, value]) => value)

  async function remove() {
    setStep('deleting')
    try {
      await onDelete()
    } catch {
      setStep('failed')
    }
  }

  return (
    <Modal title={album.title} onClose={onClose}>
      <div className="large-cover">
        <Cover store={store} album={album} revision={revision} />
      </div>
      <dl className="facts">
        {rows.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <a className="secondary link-button" href={youtubeSearch(album)} target="_blank" rel="noopener noreferrer">
        Find on YouTube
      </a>
      {step === 'failed' && <p role="alert">Couldn't delete this album. It is still in your collection.</p>}
      {step === 'view' || step === 'failed' ? (
        <div className="actions">
          <button className="secondary" onClick={() => setStep('confirm')}>
            Delete
          </button>
          <button className="primary" onClick={onEdit}>
            Edit
          </button>
        </div>
      ) : (
        <div role="group" aria-label="Confirm delete">
          <p>Delete {album.title} from this phone?</p>
          <div className="actions">
            <button className="secondary" autoFocus onClick={() => setStep('view')} disabled={step === 'deleting'}>
              Keep album
            </button>
            <button className="danger" onClick={remove} disabled={step === 'deleting'}>
              Delete album
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}
