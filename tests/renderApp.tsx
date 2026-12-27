import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Album } from '../src/domain/album'
import { openStore } from '../src/storage/store'
import { App } from '../src/ui/App'

let n = 0

export async function renderApp(albums: Album[] = []) {
  const store = await openStore(`app-test-${n++}`)
  for (const album of albums) await store.putAlbum(album)
  const view = render(<App store={store} />)
  return { store, user: userEvent.setup(), ...view }
}
