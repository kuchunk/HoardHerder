import '@testing-library/jest-dom/vitest'
import 'fake-indexeddb/auto'

let urls = 0
URL.createObjectURL = () => `blob:test-${urls++}`
URL.revokeObjectURL = () => {}

// jsdom may not implement modal dialogs.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true
}
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('No network in tests') }))
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
