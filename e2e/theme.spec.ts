import { expect, test, type Page } from '@playwright/test'
import { importSample, serveCovers } from './helpers'

/** Lowest contrast between each element's text and what is painted behind it. */
const contrast = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll(all => {
    const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    const rgba = (color: string) => {
      context.clearRect(0, 0, 1, 1)
      context.fillStyle = color
      context.fillRect(0, 0, 1, 1)
      return [...context.getImageData(0, 0, 1, 1).data]
    }
    const light = (color: string) => {
      const [r, g, b] = rgba(color).map(v => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const behind = (el: Element | null): string => {
      if (!el) return 'white'
      const color = getComputedStyle(el).backgroundColor
      return rgba(color)[3] === 255 ? color : behind(el.parentElement)
    }
    return Math.min(
      ...all.map(el => {
        const [a, b] = [light(getComputedStyle(el).color), light(behind(el))]
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      }),
    )
  })

test('the title uses the secondary color, and the built-in theme is readable', async ({ context, page }) => {
  const color = (selector: string) => page.locator(selector).evaluate(el => getComputedStyle(el).color)
  await context.route('**/app.config.json', route => route.fulfill({ json: { colors: { secondary: '#00ff00' }, fontColors: { primary: '#fff400', secondary: '#ffffff' } } }))
  await page.goto('')
  await expect.poll(() => color('h1')).toBe('rgb(0, 255, 0)')
  expect(await color('.sub-header')).toBe('rgb(255, 244, 0)')

  await context.unroute('**/app.config.json')
  await context.route('**/app.config.json', route => route.fulfill({ json: {} }))
  await page.goto('')
  await expect.poll(() => color('h1')).not.toBe('rgb(0, 255, 0)')
  for (const selector of ['h1', '.sub-header', '.primary']) expect(await contrast(page, selector), selector).toBeGreaterThan(4.5)
})

test('light text on a dark background is readable everywhere', async ({ context, page }) => {
  await serveCovers(context)
  await context.route('**/app.config.json', route =>
    route.fulfill({
      json: {
        colors: { primary: '#12057e', secondary: '#ff00a7', background: '#101020' },
        fontColors: { primary: '#ffffff', secondary: '#ffffff' },
      },
    }),
  )
  await page.goto('')
  await importSample(page)
  const readable = async (selector: string) => expect(await contrast(page, selector), selector).toBeGreaterThan(4.5)
  for (const selector of ['h1', 'input[type=search]', '.cover-title', '.artist-header']) await readable(selector)
  await page.getByRole('tab', { name: 'List', exact: true }).click()
  await page.getByRole('button', { name: /^Night Bus/ }).click()
  await readable('.rows button')
  await page.getByRole('button', { name: 'Add album' }).click()
  await page.getByRole('button', { name: 'Save' }).click()
  for (const selector of ['.field input', '.field select', '.field textarea', '.error', '.actions .secondary']) await readable(selector)
})

test('filters are readable, easy to tap and fit the smallest iPhone', async ({ context, page }) => {
  await serveCovers(context)
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('')
  await importSample(page)
  await page.getByRole('button', { name: 'Filters' }).click()
  await page.getByLabel('Filter by genre').selectOption({ label: 'Rock (6)' })
  await page.getByLabel('Filter by decade').selectOption({ label: '1980s' })
  await expect(page.getByRole('button', { name: / by / })).toHaveCount(2)
  const heights = await page.locator('.filters select, .filter-bar button, .filter-button').evaluateAll(all => all.map(e => e.getBoundingClientRect().height))
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(44)
  expect(await contrast(page, '.filters select')).toBeGreaterThan(4.5)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('the filter names are not cut off on a standard iPhone', async ({ context, page }) => {
  await serveCovers(context)
  await page.setViewportSize({ width: 375, height: 667 })
  await page.goto('')
  await importSample(page)
  await page.getByRole('button', { name: 'Filters' }).click()
  await page.evaluate(() => document.fonts.ready)
  const cut = await page.locator('.filters select').evaluateAll(all =>
    all.flatMap(el => {
      const style = getComputedStyle(el)
      const context = document.createElement('canvas').getContext('2d')!
      context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      const room = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      const text = (el as HTMLSelectElement).selectedOptions[0].text
      return context.measureText(text).width > room ? [text] : []
    }),
  )
  expect(cut).toEqual([])
})
