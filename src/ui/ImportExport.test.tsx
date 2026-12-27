import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import sample from '../../tests/fixtures/sample-collection.json?raw'
import { mk } from '../../tests/mk'
import { renderApp } from '../../tests/renderApp'

const file = (text: string) => new File([text], 'collection.json', { type: 'application/json' })

async function pick(user: UserEvent, text: string) {
  await user.click(await screen.findByRole('button', { name: 'Menu' }))
  await user.click(screen.getByRole('button', { name: 'Import' }))
  await user.upload(screen.getByLabelText('Choose a file'), file(text))
}
const dialog = () => within(screen.getByRole('dialog'))
const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

test('preview shows counts before anything is stored', async () => {
  const { user, store } = await renderApp()
  await user.click(await screen.findByRole('button', { name: 'Import collection' }))
  await user.upload(screen.getByLabelText('Choose a file'), file(sample))
  expect(await dialog().findByText('12 albums')).toBeVisible()
  expect(await store.listAlbums()).toHaveLength(0)
  await user.click(dialog().getByRole('button', { name: /^Append/ }))
  await closed()
  expect(await store.listAlbums()).toHaveLength(12)
})

test('a bad file shows its message and changes nothing', async () => {
  const { user, store } = await renderApp([mk({ artist: 'A', title: 'B' })])
  await pick(user, 'oops')
  expect(await screen.findByText("This file isn't valid JSON.")).toBeVisible()
  expect(screen.queryByRole('button', { name: /^Overwrite/ })).toBeNull()
  expect(await store.listAlbums()).toHaveLength(1)
})

test('the same file can be chosen again', async () => {
  const { user } = await renderApp()
  await pick(user, 'oops')
  await screen.findByText("This file isn't valid JSON.")
  expect((screen.getByLabelText('Choose a file') as HTMLInputElement).value).toBe('')
})

test('skipped and repeated entries are listed', async () => {
  const { user } = await renderApp()
  await pick(user, JSON.stringify([{ artist: 'A', title: 'B' }, { artist: 'a', title: 'b' }, { artist: 'Lonely' }]))
  expect(await screen.findByText(/Entry 3 \(Lonely\)/)).toBeInTheDocument()
  expect(screen.getByText('b by a')).toBeInTheDocument()
})

test('append keeps phone changes', async () => {
  const { user, store } = await renderApp([mk({ artist: 'A', title: 'B', notes: 'mine', changedOnPhone: true })])
  await pick(user, JSON.stringify([{ artist: 'A', title: 'B', notes: 'file' }, { artist: 'A', title: 'C' }]))
  await user.click(await screen.findByRole('button', { name: 'Append 1 new' }))
  await closed()
  expect((await store.listAlbums()).map(a => a.title + a.notes).sort()).toEqual(['Bmine', 'C'])
})

test('append is unavailable when nothing is new', async () => {
  const { user } = await renderApp([mk({ artist: 'A', title: 'B' })])
  await pick(user, JSON.stringify([{ artist: 'A', title: 'B' }]))
  expect(await screen.findByRole('button', { name: 'Append 0 new' })).toBeDisabled()
})

test('overwrite warns with both lists', async () => {
  const share = vi.fn(async () => {})
  Object.assign(navigator, { canShare: () => true, share })
  const { user, store } = await renderApp([
    mk({ artist: 'A', title: 'Shop find', changedOnPhone: true }),
    mk({ artist: 'A', title: 'B', notes: 'mine', changedOnPhone: true }),
  ])
  const text = JSON.stringify([{ artist: 'A', title: 'B' }])
  await pick(user, text)
  await user.click(await screen.findByRole('button', { name: 'Overwrite all' }))
  expect(dialog().getByText('Shop find by A')).toBeVisible()
  expect(dialog().getByText('B by A')).toBeVisible()
  await user.click(dialog().getByRole('button', { name: 'Export first' }))
  expect(share).toHaveBeenCalledTimes(1)
  await user.click(dialog().getByRole('button', { name: 'Cancel' }))
  expect(await store.listAlbums()).toHaveLength(2)
  await user.click(await screen.findByRole('button', { name: 'Overwrite all' }))
  await user.click(dialog().getByRole('button', { name: 'Continue' }))
  await closed()
  expect(await store.listAlbums()).toMatchObject([{ title: 'B', notes: '', changedOnPhone: false }])
  Object.assign(navigator, { canShare: undefined, share: undefined })
})

test('overwrite without phone changes asks one simple confirmation', async () => {
  const { user, store } = await renderApp([mk({ artist: 'A', title: 'B' })])
  await pick(user, JSON.stringify([{ artist: 'A', title: 'B', notes: 'new' }]))
  await user.click(await screen.findByRole('button', { name: 'Overwrite all' }))
  expect(screen.queryByRole('button', { name: 'Export first' })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Continue' }))
  await closed()
  expect((await store.listAlbums())[0].notes).toBe('new')
})

test('a failed import says nothing was changed', async () => {
  const { user, store } = await renderApp()
  store.addAlbums = async () => { throw new DOMException('full', 'QuotaExceededError') }
  await pick(user, sample)
  await user.click(await screen.findByRole('button', { name: /^Append/ }))
  expect(await screen.findByText("Couldn't import. Nothing was changed.")).toBeVisible()
})

test('menu shows the count, last import date and failed covers', async () => {
  const { user } = await renderApp()
  await pick(user, JSON.stringify([{ artist: 'A', title: 'B', image: 'https://covers.test/b.jpg' }]))
  await user.click(await screen.findByRole('button', { name: /^Append/ }))
  await closed()
  await user.click(screen.getByRole('button', { name: 'Menu' }))
  expect(dialog().getByText('1 album')).toBeVisible()
  expect(dialog().getByText(new Date().toLocaleDateString(undefined, { dateStyle: 'medium' }))).toBeVisible()
  expect(await dialog().findByText("1 cover couldn't be saved")).toBeVisible()
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array([1]), { headers: { 'content-type': 'image/jpeg' } })))
  await user.click(dialog().getByRole('button', { name: 'Retry missing covers' }))
  await waitFor(() => expect(dialog().queryByText("1 cover couldn't be saved")).toBeNull())
})

test('cover progress shows without blocking the app', async () => {
  let n = 0
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (!url.includes('covers.test') || n++ > 0) return new Promise(() => {})
    return new Response(new Uint8Array([1]), { headers: { 'content-type': 'image/jpeg' } })
  }))
  await renderApp(['a', 'b', 'c'].map(t => mk({ artist: 'A', title: t, image: `https://covers.test/${t}.jpg` })))
  expect(await screen.findByText('Saving covers 1 of 3')).toBeVisible()
  expect(screen.getByRole('button', { name: 'a by A' })).toBeVisible()
})
