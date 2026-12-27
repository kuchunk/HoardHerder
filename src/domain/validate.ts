import { albumKey, type Album, type AlbumFields } from './album'

export type FormErrors = Partial<Record<keyof AlbumFields, string>>

export function isWebLink(text: string): boolean {
  try {
    return ['http:', 'https:'].includes(new URL(text).protocol)
  } catch {
    return false
  }
}

export function validateAlbum(f: AlbumFields): FormErrors {
  const errors: FormErrors = {}
  const year = f.year.trim()
  const rating = f.rating.trim()
  const image = f.image.trim()
  if (!f.artist.trim()) errors.artist = 'Enter an artist.'
  if (!f.title.trim()) errors.title = 'Enter an album title.'
  if (year && !/^\d{4}$/.test(year)) errors.year = 'Use four digits, like 1977.'
  if (rating && !/^([0-4](\.[05])?|5(\.0)?)$/.test(rating)) errors.rating = 'Use 0 to 5 in half steps.'
  if (image && !isWebLink(image)) errors.image = 'Use a web link that starts with http:// or https://.'
  return errors
}

export function findDuplicate(albums: Album[], f: AlbumFields, exceptId?: string): Album | undefined {
  const key = albumKey(f)
  return albums.find(a => a.id !== exceptId && albumKey(a) === key)
}
