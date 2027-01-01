import type { Collection } from '../state/useCollection'
import type { Covers } from '../state/useCovers'
import { countLabel } from './CoversScreen'
import { Modal } from './Modal'

interface Props {
  collection: Collection
  covers: Covers
  onImport(): void
  onExport(): void
  onClose(): void
}

export function Menu({ collection, covers, onImport, onExport, onClose }: Props) {
  const { albums, wishes, lastImport } = collection
  const failed = covers.progress?.failed ?? 0
  return (
    <Modal title="Menu" onClose={onClose}>
      <dl className="facts">
        <div>
          <dt>Collection</dt>
          <dd>{countLabel(albums.length)}</dd>
        </div>
        <div>
          <dt>Wish list</dt>
          <dd>{countLabel(wishes.length)}</dd>
        </div>
        <div>
          <dt>Last import</dt>
          <dd>{lastImport ? new Date(lastImport).toLocaleDateString(undefined, { dateStyle: 'medium' }) : 'Never'}</dd>
        </div>
      </dl>
      <div className="menu">
        <button className="primary" onClick={onImport}>
          Import
        </button>
        <button className="secondary" onClick={onExport} disabled={albums.length === 0}>
          Export
        </button>
        {failed > 0 && <p role="status">{`${failed} ${failed === 1 ? 'cover' : 'covers'} couldn't be saved`}</p>}
        {covers.error && <p role="alert">{covers.error}</p>}
        {(failed > 0 || covers.error) && (
          <button className="secondary" onClick={covers.retry} disabled={covers.running}>
            Retry missing covers
          </button>
        )}
      </div>
    </Modal>
  )
}
