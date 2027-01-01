import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { mk } from '../../tests/mk'
import { renderApp } from '../../tests/renderApp'

const owned = () => [
  mk({ artist: 'The Cure', title: 'Wish', genre: 'rock', year: '1992', rating: '5' }),
  mk({ artist: 'The Cure', title: 'The Top', genre: 'rock', year: '1984', rating: '3.5' }),
  mk({ artist: 'Kneecap', title: 'Fine Art', genre: 'rap', year: '2024', rating: '5' }),
]
const wanted = () => [mk({ artist: 'The Cure', title: 'Pornography', genre: 'rock', year: '1982', rating: '5' })]

const shown = () => screen.queryAllByRole('button', { name: / by / }).map(b => b.getAttribute('aria-label')!.split(' by ')[0])
const panel = () => within(screen.getByRole('dialog'))
const open = async (user: UserEvent) => user.click(await screen.findByRole('button', { name: /^Filter/ }))
const apply = async (user: UserEvent) => user.click(panel().getByRole('button', { name: /^Show/ }))

test('genre, year and rating narrow the covers together', async () => {
  const { user } = await renderApp(owned())
  await open(user)
  await user.click(panel().getByRole('button', { name: 'Rock 2' }))
  expect(panel().getByRole('button', { name: 'Rock 2' })).toHaveAttribute('aria-pressed', 'true')
  expect(panel().getByRole('button', { name: 'Show 2 albums' })).toBeVisible()
  await user.click(panel().getByRole('button', { name: '1990s' }))
  expect(panel().getByLabelText('From')).toHaveValue('1990')
  expect(panel().getByLabelText('To')).toHaveValue('1999')
  await user.click(panel().getByRole('button', { name: '4+' }))
  await user.click(panel().getByRole('button', { name: 'Show 1 album' }))
  expect(shown()).toEqual(['Wish'])
  expect(screen.getByText('Rock · 1990–1999 · 4+ stars')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Clear filters' }))
  expect(shown()).toHaveLength(3)
})

test('closing the panel without Show changes nothing', async () => {
  const { user } = await renderApp(owned())
  await open(user)
  await user.click(panel().getByRole('button', { name: 'Rap 1' }))
  await user.click(panel().getByRole('button', { name: 'Close' }))
  expect(shown()).toHaveLength(3)
  await open(user)
  expect(panel().getByRole('button', { name: 'Rap 1' })).toHaveAttribute('aria-pressed', 'false')
})

test('choices can be undone one by one or all at once', async () => {
  const { user } = await renderApp(owned())
  await open(user)
  await user.click(panel().getByRole('button', { name: 'Rap 1' }))
  await user.click(panel().getByRole('button', { name: 'Rap 1' }))
  await user.click(panel().getByRole('button', { name: '1980s' }))
  await user.click(panel().getByRole('button', { name: '1980s' }))
  expect(panel().getByLabelText('From')).toHaveValue('')
  await user.click(panel().getByRole('button', { name: '5' }))
  await user.click(panel().getByRole('button', { name: 'Clear' }))
  await user.click(panel().getByRole('button', { name: 'Show 3 albums' }))
  expect(shown()).toHaveLength(3)
  expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull()
})

test('a half-typed year is explained, not applied', async () => {
  const { user } = await renderApp(owned())
  await open(user)
  await user.type(panel().getByLabelText('From'), '19')
  await apply(user)
  expect(panel().getByLabelText('From')).toHaveAccessibleDescription('Use four digits, like 1977.')
  expect(panel().getByLabelText('From')).toHaveFocus()
})

test('filters apply to List and Wish List too', async () => {
  const { user } = await renderApp(owned(), wanted())
  await open(user)
  await user.click(panel().getByRole('button', { name: '1980s' }))
  await apply(user)
  await user.click(screen.getByRole('tab', { name: 'List' }))
  expect(screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent)).toEqual(['The Cure1'])
  await user.click(screen.getByRole('tab', { name: 'Wish List' }))
  expect(shown()).toEqual(['Pornography'])
  await open(user)
  expect(panel().getByRole('button', { name: 'Rock 1' })).toBeVisible()
})

test('an owned album hidden by a filter is never called missing', async () => {
  const { user } = await renderApp(owned())
  await open(user)
  await user.click(panel().getByRole('button', { name: 'Rap 1' }))
  await apply(user)
  await user.type(screen.getByRole('searchbox'), 'the top')
  expect(screen.queryByText('Not in your collection')).toBeNull()
  expect(screen.getByText('Hidden by your filters')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Add to wish list' })).toBeNull()
  await user.click(within(screen.getByRole('main')).getByRole('button', { name: 'Clear filters' }))
  expect(shown()).toEqual(['The Top'])
})

test('a search says how many more matches are hidden, on either list', async () => {
  const { user } = await renderApp(owned(), wanted())
  await open(user)
  await user.click(panel().getByRole('button', { name: '1990s' }))
  await apply(user)
  await user.type(screen.getByRole('searchbox'), 'cure')
  expect(shown()).toEqual(['Wish'])
  expect(screen.getByText('2 more matches are hidden by your filters.')).toBeVisible()
})

test('a search for something in neither list still says so while filtering', async () => {
  const { user } = await renderApp(owned())
  await open(user)
  await user.click(panel().getByRole('button', { name: 'Rap 1' }))
  await apply(user)
  await user.type(screen.getByRole('searchbox'), 'zzz')
  expect(screen.getByText('Not in your collection')).toBeVisible()
})

test('filters nothing matches are explained', async () => {
  const { user } = await renderApp(owned())
  await open(user)
  await user.type(panel().getByLabelText('From'), '1950')
  await user.type(panel().getByLabelText('To'), '1959')
  await user.click(panel().getByRole('button', { name: 'Show 0 albums' }))
  expect(screen.getByText('No albums match your filters')).toBeVisible()
})

test('adding an album the filters would hide clears them', async () => {
  const { user } = await renderApp(owned())
  await open(user)
  await user.click(panel().getByRole('button', { name: 'Rap 1' }))
  await apply(user)
  await user.click(screen.getByRole('button', { name: 'Add album' }))
  await user.type(screen.getByLabelText('Artist'), 'Muse')
  await user.type(screen.getByLabelText('Album title'), 'Drones')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(shown()).toContain('Drones'))
})

test('export ignores filters', async () => {
  const share = vi.fn(async (_: { files: File[] }) => {})
  Object.assign(navigator, { canShare: () => true, share })
  const { user } = await renderApp(owned())
  await open(user)
  await user.click(panel().getByRole('button', { name: 'Rap 1' }))
  await apply(user)
  await user.click(screen.getByRole('button', { name: 'Menu' }))
  await user.click(panel().getByRole('button', { name: 'Export' }))
  expect(JSON.parse(await share.mock.calls[0][0].files[0].text())).toHaveLength(3)
  Object.assign(navigator, { canShare: undefined, share: undefined })
})
