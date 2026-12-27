import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { UpdateBar } from './UpdateBar'

vi.mock('virtual:pwa-register/react', () => ({ useRegisterSW: vi.fn() }))

const withUpdate = (ready: boolean) => {
  const updateServiceWorker = vi.fn(async () => {})
  vi.mocked(useRegisterSW).mockReturnValue({ needRefresh: [ready, vi.fn()], offlineReady: [false, vi.fn()], updateServiceWorker })
  return updateServiceWorker
}

test('is hidden without an update', () => {
  withUpdate(false)
  render(<UpdateBar />)
  expect(screen.queryByText('Update ready')).toBeNull()
})

test('reloads only when asked', async () => {
  const update = withUpdate(true)
  render(<UpdateBar />)
  expect(screen.getByText('Update ready')).toBeVisible()
  expect(update).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Reload' }))
  expect(update).toHaveBeenCalledWith(true)
})
