import { render, screen, within } from '@testing-library/react'
import { mk } from '../../tests/mk'
import { renderApp } from '../../tests/renderApp'
import { openStore } from '../storage/store'
import { App } from './App'

const some = () => [
  mk({ artist: 'The Cure', title: 'Wish', year: '1992' }),
  mk({ artist: 'Muse', title: 'The Resistance', year: '2009' }),
  mk({ artist: 'The Cure', title: 'Faith', year: '2016' }),
]

test('opens on Covers, grouped and ordered', async () => {
  await renderApp(some())
  const headings = await screen.findAllByRole('heading', { level: 2 })
  expect(headings.map(h => h.textContent)).toEqual(['Muse1', 'The Cure2'])
  expect(screen.getByRole('tab', { name: 'Covers' })).toHaveAttribute('aria-selected', 'true')
  expect(screen.getAllByRole('button', { name: / by / }).map(b => b.getAttribute('aria-label'))).toEqual([
    'The Resistance by Muse', 'Faith by The Cure', 'Wish by The Cure',
  ])
})

test('List starts closed and can open several artists', async () => {
  const { user } = await renderApp(some())
  await user.click(await screen.findByRole('tab', { name: 'List' }))
  const muse = screen.getByRole('button', { name: /^Muse/ })
  const cure = screen.getByRole('button', { name: /^The Cure/ })
  expect(muse).toHaveAttribute('aria-expanded', 'false')
  expect(cure).toHaveAttribute('aria-expanded', 'false')
  expect(screen.queryByText('Wish')).toBeNull()
  await user.click(muse)
  await user.click(cure)
  expect(muse).toHaveAttribute('aria-expanded', 'true')
  expect(cure).toHaveAttribute('aria-expanded', 'true')
  expect(within(screen.getByRole('button', { name: 'Wish by The Cure' })).getByText('1992')).toBeVisible()
})

test('search carries across screens and opens matches', async () => {
  const { user } = await renderApp(some())
  await user.type(await screen.findByRole('searchbox'), 'cure')
  await user.click(screen.getByRole('tab', { name: 'List' }))
  expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(1)
  expect(screen.getByRole('button', { name: /^The Cure/ })).toHaveAttribute('aria-expanded', 'true')
  expect(screen.getByRole('searchbox')).toHaveValue('cure')
})

test('no match', async () => {
  const { user } = await renderApp(some())
  await user.type(await screen.findByRole('searchbox'), 'zzz')
  const message = screen.getByText('Not in your collection')
  expect(within(message.parentElement!).getByRole('button', { name: 'Add album' })).toBeVisible()
})

test('missing cover shows the title', async () => {
  const { container } = await renderApp([mk({ artist: 'A', title: 'No Picture' })])
  await screen.findByRole('heading', { level: 2 })
  expect(container.querySelector('.cover-missing')).toHaveTextContent('No Picture')
})

test('a stored cover is shown', async () => {
  const store = await openStore('app-cover')
  await store.putAlbum(mk({ artist: 'A', title: 'B', image: 'https://covers.test/b.jpg' }))
  await store.putCover({ url: 'https://covers.test/b.jpg', type: 'image/jpeg', bytes: new ArrayBuffer(2) })
  const { container } = render(<App store={store} />)
  await vi.waitFor(() => expect(container.querySelector('img')?.src).toMatch(/^blob:/))
})

test('shows the collection while the network hangs', async () => {
  vi.stubGlobal('fetch', () => new Promise(() => {}))
  await renderApp(some())
  expect(await screen.findByRole('button', { name: 'Wish by The Cure' })).toBeVisible()
})

test('empty collection', async () => {
  await renderApp()
  expect(await screen.findByRole('button', { name: 'Import collection' })).toBeVisible()
})

test('empty in iPhone Safari asks to install first', async () => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X)')
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  await renderApp()
  expect(await screen.findByText('Add Hoard Herder to your Home Screen first, then import from there.')).toBeVisible()
})

test('storage cannot open', async () => {
  const store = await openStore('app-broken')
  render(<App store={{ ...store, listAlbums: async () => { throw new Error('broken') } }} />)
  expect(await screen.findByText("Couldn't open your collection")).toBeVisible()
  expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Import collection' })).toBeNull()
})

test('interrupted covers resume when the app is shown again', async () => {
  const fetched = vi.fn(async () => { throw new TypeError('Load failed') })
  vi.stubGlobal('fetch', fetched)
  const covers = () => fetched.mock.calls.filter((c: unknown[]) => String(c[0]).includes('covers.test')).length
  await renderApp([mk({ artist: 'A', title: 'B', image: 'https://covers.test/b.jpg' })])
  await vi.waitFor(() => expect(covers()).toBe(1))
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.waitFor(() => expect(covers()).toBe(2))
})
