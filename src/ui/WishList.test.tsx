import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { mk } from '../../tests/mk'
import { renderApp } from '../../tests/renderApp'

const owned = () => mk({ artist: 'The Cure', title: 'Wish', genre: 'rock' })
const wanted = () =>
  mk({ artist: 'The Cure', title: 'Pornography', year: '1982', genre: 'post-punk', notes: 'UK pressing', rating: '5', image: 'https://covers.test/p.jpg' })

const openTab = async (user: UserEvent) => user.click(await screen.findByRole('tab', { name: 'Wish List' }))
const albumButtons = () => screen.queryAllByRole('button', { name: / by / }).map(b => b.getAttribute('aria-label'))
const dialog = () => within(screen.getByRole('dialog'))

async function fill(user: UserEvent, artist: string, title: string) {
  await user.type(screen.getByLabelText('Artist'), artist)
  await user.type(screen.getByLabelText('Album title'), title)
  await user.click(screen.getByRole('button', { name: 'Save' }))
}

test('wishes appear only on their own tab', async () => {
  const { user } = await renderApp([owned()], [wanted()])
  await screen.findByRole('tab', { name: 'Covers' })
  expect(albumButtons()).toEqual(['Wish by The Cure'])
  await openTab(user)
  expect(albumButtons()).toEqual(['Pornography by The Cure'])
})

test('adding from the Wish List tab saves a wish with all the same fields', async () => {
  const { user, store } = await renderApp([owned()])
  await openTab(user)
  expect(screen.getByText('Your wish list is empty.')).toBeVisible()
  await user.click(screen.getAllByRole('button', { name: 'Add to wish list' })[0])
  for (const label of ['Year', 'Genre', 'Rating', 'Cover link', 'Notes']) expect(screen.getByLabelText(label)).toBeVisible()
  await fill(user, 'Muse', 'Drones')
  expect(await screen.findByRole('button', { name: 'Drones by Muse' })).toBeVisible()
  expect((await store.listWishes()).map(w => w.title)).toEqual(['Drones'])
  expect(await store.listAlbums()).toHaveLength(1)
})

test('a wish can be edited and deleted', async () => {
  const { user, store } = await renderApp([], [wanted()])
  await openTab(user)
  await user.click(screen.getByRole('button', { name: 'Pornography by The Cure' }))
  await user.click(screen.getByRole('button', { name: 'Edit' }))
  await user.type(screen.getByLabelText('Notes'), ' only')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('UK pressing only')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Delete' }))
  await user.click(screen.getByRole('button', { name: 'Delete album' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(await store.listWishes()).toEqual([])
  expect(await store.listAlbums()).toEqual([])
})

test('Purchased moves the album with all its fields and shows it', async () => {
  const wish = wanted()
  const { user, store } = await renderApp([owned()], [wish])
  await openTab(user)
  await user.click(screen.getByRole('button', { name: 'Pornography by The Cure' }))
  await user.click(screen.getByRole('button', { name: 'Purchased' }))
  expect(await dialog().findByText('Moved to your collection.')).toBeVisible()
  expect(dialog().queryByRole('button', { name: 'Purchased' })).toBeNull()
  expect(dialog().getByText('UK pressing')).toBeVisible()
  expect(await store.listWishes()).toEqual([])
  expect((await store.listAlbums()).find(a => a.title === 'Pornography')).toEqual({ ...wish, changedOnPhone: true })
  await user.click(screen.getByRole('button', { name: 'Close' }))
  await user.click(screen.getByRole('tab', { name: 'Covers' }))
  expect(albumButtons()).toEqual(['Pornography by The Cure', 'Wish by The Cure'])
})

test('a failed purchase keeps the wish and says so', async () => {
  const { user, store } = await renderApp([], [wanted()])
  store.moveWish = async () => { throw new DOMException('full', 'QuotaExceededError') }
  await openTab(user)
  await user.click(screen.getByRole('button', { name: 'Pornography by The Cure' }))
  await user.click(screen.getByRole('button', { name: 'Purchased' }))
  expect(await screen.findByText("Couldn't move this album. It is still on your wish list.")).toBeVisible()
  expect(screen.getByRole('button', { name: 'Purchased' })).toBeEnabled()
})

test('an owned album cannot be wished for', async () => {
  const { user, store } = await renderApp([owned()])
  await openTab(user)
  await user.click(screen.getAllByRole('button', { name: 'Add to wish list' })[0])
  await fill(user, 'the cure', 'WISH')
  expect(screen.getByText('You already have this album')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Open it' }))
  expect(dialog().getByRole('heading', { name: 'Wish' })).toBeVisible()
  expect(dialog().queryByRole('button', { name: 'Purchased' })).toBeNull()
  expect(await store.listWishes()).toEqual([])
})

test('the same wish cannot be added twice', async () => {
  const { user } = await renderApp([], [wanted()])
  await openTab(user)
  await user.click(screen.getByRole('button', { name: 'Add to wish list' }))
  await fill(user, 'The Cure', 'Pornography')
  expect(screen.getByText('This album is already on your wish list')).toBeVisible()
})

test('a wish that is already owned offers to remove it instead', async () => {
  const wish = wanted()
  const { user, store } = await renderApp([mk({ artist: 'the cure', title: 'pornography', notes: 'mine' })], [wish])
  await openTab(user)
  await user.click(screen.getByRole('button', { name: 'Pornography by The Cure' }))
  expect(dialog().getByText('This album is already in your collection.')).toBeVisible()
  expect(dialog().queryByRole('button', { name: 'Purchased' })).toBeNull()
  await user.click(dialog().getByRole('button', { name: 'Remove from wish list' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(await store.listWishes()).toEqual([])
  expect((await store.listAlbums()).map(a => a.notes)).toEqual(['mine'])
})

test('searching the collection also shows a match on the wish list', async () => {
  const { user } = await renderApp([owned()], [wanted()])
  await user.type(await screen.findByRole('searchbox'), 'porno')
  expect(screen.getByText('Not in your collection')).toBeVisible()
  expect(screen.getByRole('heading', { name: 'On your wish list' })).toBeVisible()
  expect(albumButtons()).toEqual(['Pornography by The Cure'])
})

test('searching the wish list also shows an owned match', async () => {
  const { user } = await renderApp([owned()], [wanted()])
  await openTab(user)
  await user.type(screen.getByRole('searchbox'), 'wish')
  expect(screen.getByText('Not on your wish list')).toBeVisible()
  expect(screen.getByRole('heading', { name: 'In your collection' })).toBeVisible()
  expect(albumButtons()).toEqual(['Wish by The Cure'])
})

test('an album found in neither list can go straight to the wish list', async () => {
  const { user, store } = await renderApp([owned()])
  await user.type(await screen.findByRole('searchbox'), 'zzz')
  await user.click(screen.getByRole('button', { name: 'Add to wish list' }))
  await fill(user, 'Muse', 'Drones')
  await waitFor(async () => expect(await store.listWishes()).toHaveLength(1))
  expect(await screen.findByRole('tab', { name: 'Wish List' })).toHaveAttribute('aria-selected', 'true')
})

test('covers of both lists are kept', async () => {
  const url = (name: string) => `https://covers.test/${name}.jpg`
  vi.stubGlobal('fetch', vi.fn(async (link: string) => {
    if (!link.includes('covers.test')) throw new TypeError('No network')
    return new Response(new Uint8Array([1]), { headers: { 'content-type': 'image/jpeg' } })
  }))
  const { store } = await renderApp([mk({ artist: 'A', title: 'B', image: url('b') })], [mk({ artist: 'A', title: 'C', image: url('c') })])
  await waitFor(async () => expect((await store.coverUrls()).sort()).toEqual([url('b'), url('c')]))
})

test('the menu counts both lists, and export leaves wishes out', async () => {
  const share = vi.fn(async (_: { files: File[] }) => {})
  Object.assign(navigator, { canShare: () => true, share })
  const { user } = await renderApp([owned()], [wanted()])
  await user.click(await screen.findByRole('button', { name: 'Menu' }))
  expect(dialog().getAllByText('1 album')).toHaveLength(2)
  await user.click(dialog().getByRole('button', { name: 'Export' }))
  expect(JSON.parse(await share.mock.calls[0][0].files[0].text()).map((a: { title: string }) => a.title)).toEqual(['Wish'])
  Object.assign(navigator, { canShare: undefined, share: undefined })
})
