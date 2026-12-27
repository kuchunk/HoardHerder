import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { mk } from '../../tests/mk'
import { renderApp } from '../../tests/renderApp'
import { AlbumForm } from './AlbumForm'
import { App } from './App'

const wish = () =>
  mk({ artist: 'The Cure', title: 'Wish', year: '1992', genre: 'rock', notes: 'Loud', rating: '4.5', image: 'https://covers.test/w.jpg', extra: { label: 'Fiction' } })

const openWish = async (user: ReturnType<typeof userEvent.setup>) =>
  user.click(await screen.findByRole('button', { name: 'Wish by The Cure' }))

test('tapping an album shows all its fields', async () => {
  const { user } = await renderApp([wish()])
  await openWish(user)
  const dialog = within(screen.getByRole('dialog'))
  expect(dialog.getByRole('heading', { name: 'Wish' })).toBeVisible()
  for (const text of ['The Cure', '1992', 'rock', 'Loud', '4.5 out of 5', 'https://covers.test/w.jpg']) expect(dialog.getByText(text)).toBeVisible()
})

test('adding an album shows it under its artist and keeps it', async () => {
  const { user, store, unmount } = await renderApp([wish()])
  await user.click(await screen.findByRole('button', { name: 'Add album' }))
  await user.type(screen.getByLabelText('Artist'), ' The Cure ')
  await user.type(screen.getByLabelText('Album title'), 'Faith')
  await user.selectOptions(screen.getByLabelText('Rating'), '3.5')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('button', { name: 'Faith by The Cure' })).toBeVisible()
  expect(screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent)).toEqual(['The Cure2'])
  unmount()
  render(<App store={store} />)
  expect(await screen.findByRole('button', { name: 'Faith by The Cure' })).toBeVisible()
})

test('adding clears the search so the new album is visible', async () => {
  const { user } = await renderApp([wish()])
  await user.type(await screen.findByRole('searchbox'), 'zzz')
  await user.click(within(screen.getByRole('main').querySelector('.notice') as HTMLElement).getByRole('button', { name: 'Add album' }))
  await user.type(screen.getByLabelText('Artist'), 'Muse')
  await user.type(screen.getByLabelText('Album title'), 'Drones')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('button', { name: 'Drones by Muse' })).toBeVisible()
})

test('editing keeps unknown fields', async () => {
  const { user, store } = await renderApp([wish()])
  await openWish(user)
  await user.click(screen.getByRole('button', { name: 'Edit' }))
  await user.clear(screen.getByLabelText('Notes'))
  await user.type(screen.getByLabelText('Notes'), 'Louder')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(async () =>
    expect((await store.listAlbums())[0]).toMatchObject({ notes: 'Louder', extra: { label: 'Fiction' }, changedOnPhone: true }),
  )
  expect(await screen.findByText('Louder')).toBeVisible()
})

test('delete asks first', async () => {
  const { user, store } = await renderApp([wish()])
  await openWish(user)
  await user.click(screen.getByRole('button', { name: 'Delete' }))
  await user.click(screen.getByRole('button', { name: 'Keep album' }))
  expect(await store.listAlbums()).toHaveLength(1)
  await user.click(screen.getByRole('button', { name: 'Delete' }))
  await user.click(screen.getByRole('button', { name: 'Delete album' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(await store.listAlbums()).toHaveLength(0)
})

function form(props: Partial<Parameters<typeof AlbumForm>[0]> = {}) {
  const all = { albums: [], onSave: vi.fn(async () => {}), onOpenExisting: vi.fn(), onCancel: vi.fn(), ...props }
  render(<AlbumForm {...all} />)
  return { ...all, user: userEvent.setup() }
}

test('a duplicate is blocked', async () => {
  const album = wish()
  const { user, onSave, onOpenExisting } = form({ albums: [album] })
  await user.type(screen.getByLabelText('Artist'), 'the cure')
  await user.type(screen.getByLabelText('Album title'), 'WISH')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByText('You already have this album')).toBeVisible()
  expect(onSave).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Open it' }))
  expect(onOpenExisting).toHaveBeenCalledWith(album)
})

test('renaming only the capitalization of an album is allowed', async () => {
  const album = wish()
  const { user, onSave } = form({ albums: [album], initial: album })
  await user.clear(screen.getByLabelText('Album title'))
  await user.type(screen.getByLabelText('Album title'), 'WISH')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ title: 'WISH' }))
})

test('invalid fields show messages linked to their inputs', async () => {
  const { user, onSave } = form()
  await user.type(screen.getByLabelText('Year'), '77')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByLabelText('Artist')).toHaveAccessibleDescription('Enter an artist.')
  expect(screen.getByLabelText('Artist')).toHaveFocus()
  expect(screen.getByLabelText('Year')).toBeInvalid()
  expect(onSave).not.toHaveBeenCalled()
})

test('a failed save keeps the text', async () => {
  const { user } = form({ onSave: async () => { throw new DOMException('full', 'QuotaExceededError') } })
  await user.type(screen.getByLabelText('Artist'), 'Muse')
  await user.type(screen.getByLabelText('Album title'), 'Drones')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText("Couldn't save. Your changes are still here.")).toBeVisible()
  expect(screen.getByLabelText('Artist')).toHaveValue('Muse')
  expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
})

test('closing asks before discarding changes', async () => {
  const { user, onCancel } = form()
  await user.type(screen.getByLabelText('Artist'), 'M')
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(onCancel).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Keep editing' }))
  expect(screen.getByLabelText('Artist')).toHaveValue('M')
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  await user.click(screen.getByRole('button', { name: 'Discard changes' }))
  expect(onCancel).toHaveBeenCalled()
})

test('closing an untouched form does not ask', async () => {
  const { user, onCancel } = form()
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(onCancel).toHaveBeenCalled()
})

test('the iPhone does not autocorrect names', () => {
  form()
  for (const label of ['Artist', 'Album title', 'Genre']) {
    expect(screen.getByLabelText(label)).toHaveAttribute('autocorrect', 'off')
    expect(screen.getByLabelText(label)).toHaveAttribute('spellcheck', 'false')
  }
})

test('details link to a YouTube search for the album', async () => {
  const { user } = await renderApp([mk({ artist: 'Hall & Oates', title: 'Rock n Soul #1' })])
  await user.click(await screen.findByRole('button', { name: 'Rock n Soul #1 by Hall & Oates' }))
  const link = screen.getByRole('link', { name: 'Find on YouTube' })
  const url = new URL(link.getAttribute('href')!)
  expect(url.origin + url.pathname).toBe('https://www.youtube.com/results')
  expect([...url.searchParams]).toEqual([['search_query', 'Hall & Oates Rock n Soul #1']])
  expect(link).toHaveAttribute('target', '_blank')
  expect(link).toHaveAttribute('rel', 'noopener noreferrer')
})
