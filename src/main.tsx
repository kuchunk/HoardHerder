import { createRoot } from 'react-dom/client'
import { openStore } from './storage/store'
import { App } from './ui/App'
import './ui/app.css'
import { StorageError } from './ui/StorageError'

const root = createRoot(document.getElementById('root')!)

openStore().then(
  store => root.render(<App store={store} />),
  () => root.render(<StorageError />),
)
