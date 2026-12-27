import { shareFile } from './shareFile'

const stubShare = (share: () => Promise<void>, can = true) => {
  const spy = vi.fn(share)
  vi.stubGlobal('navigator', { canShare: () => can, share: spy })
  return spy
}
const watchDownload = () => vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

test('uses the share sheet with a JSON file', async () => {
  const share = stubShare(async () => {})
  expect(await shareFile('a.json', '[]')).toBe('shared')
  const file = (share.mock.calls as unknown as [{ files: File[] }][])[0][0].files[0]
  expect([file.name, file.type, await file.text()]).toEqual(['a.json', 'application/json', '[]'])
})

test('closing the share sheet is not an error', async () => {
  const click = watchDownload()
  stubShare(async () => { throw new DOMException('', 'AbortError') })
  expect(await shareFile('a.json', '[]')).toBe('cancelled')
  expect(click).not.toHaveBeenCalled()
})

test.each([
  ['sharing is unavailable', false],
  ['sharing fails', true],
])('downloads when %s', async (_, can) => {
  const click = watchDownload()
  stubShare(async () => { throw new DOMException('', 'NotAllowedError') }, can)
  expect(await shareFile('a.json', '[]')).toBe('downloaded')
  expect(click).toHaveBeenCalledTimes(1)
})
