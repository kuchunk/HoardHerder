import { useCallback, useEffect, useMemo, useState } from 'react'
import { cachedConfig, refreshConfig, type AppConfig } from '../config/config'
import { applyTheme } from '../config/theme'
import { groupByArtist, type Album } from '../domain/album'
import { findDuplicate } from '../domain/validate'
import { exportFileName, exportJson } from '../domain/exportFile'
import { describeFilters, filterAlbums, isFiltering, NO_FILTERS, type Filters } from '../domain/filter'
import { searchAlbums } from '../domain/search'
import { useCollection } from '../state/useCollection'
import { useCovers } from '../state/useCovers'
import type { Store } from '../storage/store'
import { AlbumDetails } from './AlbumDetails'
import { AlbumForm } from './AlbumForm'
import { CoversScreen, countLabel } from './CoversScreen'
import { FilterRow } from './FilterRow'
import { ImportDialog } from './ImportDialog'
import { ListScreen } from './ListScreen'
import { Menu } from './Menu'
import { shareFile } from './shareFile'
import { UpdateBar } from './UpdateBar'
import { StorageError } from './StorageError'

type Dialog =
  | { kind: 'add'; to: 'collection' | 'wishes' }
  | { kind: 'menu' } | { kind: 'import' } | { kind: 'details' | 'edit'; id: string; justPurchased?: boolean }

const TABS = [
  ['covers', 'Covers'],
  ['list', 'List'],
  ['wishes', 'Wish List'],
] as const

type Tab = (typeof TABS)[number][0]

function useConfig(store: Store): AppConfig | undefined {
  const [config, setConfig] = useState<AppConfig>()
  useEffect(() => {
    let current = true
    const show = (c?: AppConfig) => {
      if (!current || !c) return
      applyTheme(c, document.documentElement)
      setConfig(c)
    }
    const refresh = () => refreshConfig(store).then(show)
    const onVisible = () => document.visibilityState === 'visible' && void refresh()
    void cachedConfig(store).then(show).then(refresh)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      current = false
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [store])
  return config
}

/** Safari and the installed app keep separate storage, so importing in Safari would look like data loss later. */
function inIphoneBrowser(): boolean {
  return /iPhone|iPod/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches
}

export function App({ store }: { store: Store }) {
  const config = useConfig(store)
  const collection = useCollection(store)
  const { albums, wishes, status } = collection
  const everything = useMemo(() => [...albums, ...wishes], [albums, wishes])
  const covers = useCovers(store, everything, status === 'ready')
  const [tab, setTab] = useState<Tab>('covers')
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [showFilters, setShowFilters] = useState(false)
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set())
  const [dialog, setDialog] = useState<Dialog>()

  const foundAlbums = useMemo(() => searchAlbums(albums, query), [albums, query])
  const foundWishes = useMemo(() => searchAlbums(wishes, query), [wishes, query])
  const albumGroups = useMemo(() => groupByArtist(filterAlbums(foundAlbums, filters)), [foundAlbums, filters])
  const wishGroups = useMemo(() => groupByArtist(filterAlbums(foundWishes, filters)), [foundWishes, filters])
  const onWishes = tab === 'wishes'
  const found = onWishes ? foundWishes : foundAlbums
  const groups = onWishes ? wishGroups : albumGroups

  // While searching every match starts open, so what is remembered there is what was closed.
  const searching = query.trim() !== ''
  const mark = useCallback((key: string) => (searching ? `${query}\n${key}` : key), [searching, query])
  const isOpen = useCallback((key: string) => opened.has(mark(key)) !== searching, [opened, mark, searching])
  const toggle = useCallback(
    (key: string) =>
      setOpened(before => {
        const after = new Set(before)
        if (!after.delete(mark(key))) after.add(mark(key))
        return after
      }),
    [mark],
  )
  const openDetails = useCallback((album: Album) => setDialog({ kind: 'details', id: album.id }), [])

  const filtering = isFiltering(filters)
  const clearFilters = () => setFilters(NO_FILTERS)
  const shownCount = [...albumGroups, ...wishGroups].reduce((n, g) => n + g.albums.length, 0)
  // Without this, a filter could make an owned album look missing.
  const hiddenMatches = searching ? foundAlbums.length + foundWishes.length - shownCount : 0

  // A search in one list also shows what the other list has.
  const otherGroups = !searching ? [] : onWishes ? albumGroups : wishGroups

  const selected = dialog && 'id' in dialog ? everything.find(a => a.id === dialog.id) : undefined
  const selectedIsWish = selected !== undefined && wishes.includes(selected)
  const formIsForWish = dialog?.kind === 'add' ? dialog.to === 'wishes' : selectedIsWish
  const addHere = () => setDialog({ kind: 'add', to: onWishes ? 'wishes' : 'collection' })
  const addWish = () => setDialog({ kind: 'add', to: 'wishes' })
  const close = () => setDialog(undefined)
  const exportAlbums = () => void shareFile(exportFileName(new Date()), exportJson(albums))
  const { progress } = covers

  if (status === 'error') return <StorageError />
  if (status === 'loading' || !config) return <main aria-busy="true" />

  return (
    <>
      <UpdateBar />
      <header className="masthead">
        <h1>{config.header}</h1>
        {config.subHeader && <p className="sub-header">{config.subHeader}</p>}
        {config.description && <p>{config.description}</p>}
      </header>
      <div className="toolbar">
        <div className="search-row">
          <input
            type="search"
            aria-label="Search artist or album"
            placeholder="Search artist or album"
            autoComplete="off"
            autoCorrect="off"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
          {(filtering || everything.length > 0) && (
            <button
              className="filter-button"
              aria-label={filtering ? 'Filters (on)' : 'Filters'}
              aria-expanded={showFilters}
              data-on={filtering || undefined}
              onClick={() => setShowFilters(shown => !shown)}
            >
              Filters
            </button>
          )}
        </div>
        {showFilters && <FilterRow filters={filters} albums={onWishes ? wishes : albums} onChange={setFilters} />}
        {filtering && (
          <div className="filter-bar">
            <div>
              <p>{`${describeFilters(filters)}: ${countLabel(groups.reduce((n, g) => n + g.albums.length, 0))}`}</p>
              {hiddenMatches > 0 && groups.length > 0 && (
                <p role="status">
                  {hiddenMatches === 1 ? '1 more match is' : `${hiddenMatches} more matches are`} hidden by your filters.
                </p>
              )}
            </div>
            <button aria-label="Clear filters" onClick={clearFilters}>
              Clear
            </button>
          </div>
        )}
        <div className="toolbar-row">
          <div className="tabs" role="tablist" aria-label="View">
            {TABS.map(([id, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} aria-controls="screen" onClick={() => setTab(id)}>
                {label}
              </button>
            ))}
          </div>
          <button className="icon" aria-label={onWishes ? 'Add to wish list' : 'Add album'} onClick={addHere}>
            <span aria-hidden="true">+</span>
          </button>
          <button className="icon" aria-label="Menu" onClick={() => setDialog({ kind: 'menu' })}>
            <span aria-hidden="true">⋯</span>
          </button>
        </div>
      </div>
      {covers.running && progress && progress.done < progress.total && (
        <p className="cover-status" role="status">{`Saving covers ${progress.done} of ${progress.total}`}</p>
      )}
      {covers.error && (
        <p className="cover-status" role="alert">
          {covers.error}
        </p>
      )}
      <main>
        <div id="screen" role="tabpanel" aria-label={TABS.find(([id]) => id === tab)![1]}>
          {onWishes && wishes.length === 0 ? (
            <div className="notice">
              <p>Your wish list is empty.</p>
              <button className="primary" onClick={addWish}>
                Add to wish list
              </button>
            </div>
          ) : !onWishes && albums.length === 0 ? (
            <div className="notice">
              <p>Your collection is empty.</p>
              {inIphoneBrowser() && <p>Add Hoard Herder to your Home Screen first, then import from there.</p>}
              <button className="primary" onClick={() => setDialog({ kind: 'import' })}>
                Import collection
              </button>
            </div>
          ) : groups.length === 0 && found.length > 0 ? (
            <div className="notice">
              <p role="status">{searching ? 'Hidden by your filters' : 'No albums match your filters'}</p>
              <button className="primary" onClick={clearFilters}>
                Clear filters
              </button>
            </div>
          ) : groups.length === 0 ? (
            <div className="notice">
              <p role="status">{onWishes ? 'Not on your wish list' : 'Not in your collection'}</p>
              {!onWishes && (
                <button className="primary" onClick={addHere}>
                  Add album
                </button>
              )}
              {otherGroups.length === 0 && (
                <button className={onWishes ? 'primary' : 'secondary'} onClick={addWish}>
                  Add to wish list
                </button>
              )}
            </div>
          ) : tab !== 'list' ? (
            <CoversScreen groups={groups} store={store} revision={covers.revision} onOpen={openDetails} />
          ) : (
            <ListScreen groups={groups} isOpen={isOpen} onToggle={toggle} onOpen={openDetails} />
          )}
          {otherGroups.length > 0 && (
            <>
              <h2 className="other-list">{onWishes ? 'In your collection' : 'On your wish list'}</h2>
              <CoversScreen groups={otherGroups} store={store} revision={covers.revision} onOpen={openDetails} />
            </>
          )}
        </div>
      </main>
      {dialog?.kind === 'details' && selected && (
        <AlbumDetails
          key={selected.id}
          album={selected}
          store={store}
          revision={covers.revision}
          wish={
            selectedIsWish
              ? {
                  owned: findDuplicate(albums, selected) !== undefined,
                  onPurchase: async () => {
                    await collection.purchase(selected)
                    setDialog({ kind: 'details', id: selected.id, justPurchased: true })
                  },
                  onRemove: async () => {
                    await collection.removeWish(selected.id)
                    close()
                  },
                }
              : undefined
          }
          justPurchased={dialog.justPurchased}
          onEdit={() => setDialog({ kind: 'edit', id: selected.id })}
          onDelete={async () => {
            await (selectedIsWish ? collection.removeWish : collection.remove)(selected.id)
            close()
          }}
          onClose={close}
        />
      )}
      {(dialog?.kind === 'add' || (dialog?.kind === 'edit' && selected)) && (
        <AlbumForm
          initial={selected}
          albums={albums}
          wishes={formIsForWish ? wishes : undefined}
          onSave={async fields => {
            const saved = await (formIsForWish ? collection.saveWish : collection.save)(fields, selected?.id)
            if (selected) openDetails(saved)
            else {
              setQuery('')
              if (filterAlbums([saved], filters).length === 0) clearFilters()
              if (formIsForWish) setTab('wishes')
              close()
            }
          }}
          onOpenExisting={openDetails}
          onCancel={() => (selected ? openDetails(selected) : close())}
        />
      )}
      {dialog?.kind === 'menu' && (
        <Menu
          collection={collection}
          covers={covers}
          onImport={() => setDialog({ kind: 'import' })}
          onExport={exportAlbums}
          onClose={close}
        />
      )}
      {dialog?.kind === 'import' && <ImportDialog collection={collection} onExport={exportAlbums} onClose={close} />}
    </>
  )
}
