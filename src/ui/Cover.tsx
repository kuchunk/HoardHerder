import { useEffect, useRef, useState } from 'react'
import type { Album } from '../domain/album'
import type { Store } from '../storage/store'

interface Props {
  store: Store
  album: Album
  revision: number
}

/** Decorative: whatever shows a cover also shows the title as text. */
export function Cover({ store, album, revision }: Props) {
  const [loaded, setLoaded] = useState<{ link: string; src: string }>()
  const shown = useRef<string>(undefined)
  const link = album.image

  useEffect(() => {
    if (!link || shown.current === link) return
    let current = true
    store.getCover(link).then(
      cover => {
        if (!current || !cover) return
        shown.current = link
        setLoaded({ link, src: URL.createObjectURL(new Blob([cover.bytes], { type: cover.type })) })
      },
      () => {},
    )
    return () => {
      current = false
    }
  }, [store, link, revision])

  useEffect(() => {
    if (loaded) return () => URL.revokeObjectURL(loaded.src)
  }, [loaded])

  if (loaded?.link === link) return <img className="cover" src={loaded.src} alt="" loading="lazy" decoding="async" />
  return (
    <span className="cover cover-missing" aria-hidden="true">
      {album.title}
    </span>
  )
}
