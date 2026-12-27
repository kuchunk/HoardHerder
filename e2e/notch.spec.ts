import { expect, test } from '@playwright/test'
import { importSample, serveCovers } from './helpers'

const NOTCH = 59

test('header and search stay clear of the notch and of each other', async ({ context, page }) => {
  await serveCovers(context)
  const cdp = await context.newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: NOTCH } })
  await page.goto('')
  await importSample(page)
  const onTop = (selector: string) =>
    page.locator(selector).evaluate(el => {
      const r = el.getBoundingClientRect()
      return [r.top + 3, r.bottom - 3].every(y => document.elementFromPoint(r.left + 5, y) === el)
    })
  expect((await page.locator('h1').boundingBox())!.y).toBeGreaterThanOrEqual(NOTCH)
  for (const selector of ['h1', '.sub-header', 'input[type=search]']) expect(await onTop(selector), selector).toBe(true)

  await page.evaluate(() => scrollTo(0, 400))
  expect((await page.locator('input[type=search]').boundingBox())!.y).toBeGreaterThanOrEqual(NOTCH)
  expect(await onTop('input[type=search]')).toBe(true)
  // Albums must not show through behind the clock.
  expect(await page.evaluate(() => document.elementFromPoint(100, 30)?.className)).toBe('toolbar')
})
