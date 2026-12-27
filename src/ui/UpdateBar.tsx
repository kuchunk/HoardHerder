import { useRegisterSW } from 'virtual:pwa-register/react'

/** Never reloads by itself, so a half-filled form is safe. */
export function UpdateBar() {
  const {
    needRefresh: [ready],
    updateServiceWorker,
  } = useRegisterSW()
  if (!ready) return null
  return (
    <div className="update-bar" role="status">
      <span>Update ready</span>
      <button onClick={() => void updateServiceWorker(true)}>Reload</button>
    </div>
  )
}
