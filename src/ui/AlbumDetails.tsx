import { useState } from 'react'
import type { Album } from '../domain/album'
import type { Store } from '../storage/store'
import { Cover } from './Cover'
import { Modal } from './Modal'

interface Props {
  album: Album
  store: Store
  revision: number
  /** Given when the album is on the wish list. */
  wish?: { owned: boolean; onPurchase(): Promise<void>; onRemove(): Promise<void> }
  justPurchased?: boolean
  onEdit(): void
  onDelete(): Promise<void>
  onClose(): void
}

/** A search, because the collection holds no video addresses. */
function youtubeSearch(album: Album): string {
  return `https://www.youtube.com/results?${new URLSearchParams({ search_query: `${album.artist} ${album.title}` })}`
}

export function AlbumDetails({ album, store, revision, wish, justPurchased, onEdit, onDelete, onClose }: Props) {
  const [step, setStep] = useState<'view' | 'confirm' | 'deleting' | 'failed'>('view')
  const [move, setMove] = useState<'idle' | 'moving' | 'failed'>('idle')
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

  async function leaveWishList(work: () => Promise<void>) {
    setMove('moving')
    try {
      await work()
      setMove('idle')
    } catch {
      setMove('failed')
    }
  }

  return (
    <Modal title={album.title} onClose={onClose}>
      {justPurchased && (
        <p className="note" role="status">
          Moved to your collection.
        </p>
      )}
      {wish?.owned && <p className="note">This album is already in your collection.</p>}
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
      {wish && (
        <button
          className="primary wide"
          disabled={move === 'moving'}
          onClick={() => leaveWishList(wish.owned ? wish.onRemove : wish.onPurchase)}
        >
          {wish.owned ? 'Remove from wish list' : 'Purchased'}
        </button>
      )}
      {move === 'failed' && (
        <p className="error" role="alert">
          {wish?.owned ? "Couldn't remove this album from your wish list." : "Couldn't move this album. It is still on your wish list."}
        </p>
      )}
      <a className="secondary link-button" href={youtubeSearch(album)} target="_blank" rel="noopener noreferrer">
        Find on YouTube
      </a>
      {step === 'failed' && <p role="alert">Couldn't delete this album. It is still {wish ? 'on your wish list' : 'in your collection'}.</p>}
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
          <p>{wish ? `Delete ${album.title} from your wish list?` : `Delete ${album.title} from this phone?`}</p>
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
