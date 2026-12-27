# Hoard Herder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An installable, offline iPhone web app for browsing and maintaining a vinyl collection imported from JSON.

**Architecture:** A static React app with no backend. Pure rules (matching, import, export, search) live in `src/domain`, phone storage in `src/storage`, theming in `src/config`, and screens in `src/ui`. A service worker makes the app open offline; IndexedDB holds albums and covers.

**Tech Stack:** React 19, TypeScript 7, Vite 8, vite-plugin-pwa 2, idb 8, @fontsource 6, Vitest 5, Testing Library, fake-indexeddb, Playwright. Node 24.

**Spec:** `docs/superpowers/specs/2026-12-27-hoard-herder-design.md`

**Repository:** `https://github.com/kuchunk/HoardHerder` (empty on 2026-12-27). **Site:** `https://kuchunk.github.io/HoardHerder/`

## Global Constraints

- App name is `Hoard Herder`. Vite `base` is `/HoardHerder/`.
- No backend, accounts, analytics or runtime third-party requests, except downloading cover links.
- The real collection file is never committed. `Vinyl_Record_Collection_*.json` is in `.gitignore` before the first commit.
- Spelling and capitalization in collection data are never changed; only outer spaces are trimmed.
- Exported values are strings. `id` and `changedOnPhone` are never exported. Unknown fields are kept.
- Tap targets are at least 44 by 44 points. Inputs use at least 16px text, so iOS does not zoom.
- Every control has an accessible name. Dialogs use the native `<dialog>` element.
- Unit tests never read `public/config/app.config.json`: the owner edits it, and an edit must not block publishing.

## Review Focus

1. **Curly apostrophes.** The iPhone keyboard types `Don’t`; the file has `Don't`. They must count as the same album. (Task 1)
2. **Overwrite with an empty or unusable file.** It must be rejected, never empty the collection. (Task 2)
3. **iOS suspends the app during cover downloads.** Finished covers are kept and the rest resume on return. (Tasks 3, 7)
4. **Weak signal, where requests hang instead of failing.** The collection must show immediately, without waiting on the network. (Tasks 4, 5)
5. **Storage is full or a write fails.** The user sees an error, the collection stays intact, and the form keeps its text. (Tasks 3, 6)

## File Map

| Path | Responsibility |
|---|---|
| `src/domain/album.ts` | Types, matching keys, sorting, grouping |
| `src/domain/search.ts` | Search matching |
| `src/domain/validate.ts` | Add/Edit form rules |
| `src/domain/importFile.ts` | Reading a file, Append and Overwrite planning |
| `src/domain/exportFile.ts` | Export text and file name |
| `src/storage/store.ts` | IndexedDB access |
| `src/storage/covers.ts` | Cover download and cleanup |
| `src/config/config.ts`, `fonts.ts`, `theme.ts` | Config loading, bundled fonts, CSS variables |
| `src/state/useCollection.ts`, `useCovers.ts` | Connect storage to screens |
| `src/ui/*.tsx`, `src/ui/app.css` | Screens and dialogs |
| `src/ui/shareFile.ts` | Share sheet with download fallback |
| `public/config/app.config.json` | The owner's editable config |
| `tests/fixtures/sample-collection.json` | Small invented collection |
| `e2e/*.spec.ts` | Browser tests |
| `.github/workflows/deploy.yml` | Test, build, publish |

Unit tests sit beside their source as `*.test.ts(x)`.

---

### Task 1: Project setup and album rules

**Files:** Create `.gitignore`, `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/domain/album.ts`, `src/domain/search.ts`, `src/domain/validate.ts`, and their tests.

**Interfaces, produces:**

```ts
// album.ts
export const FIELDS = ['artist','title','year','genre','image','notes','rating'] as const
export type AlbumFields = Record<(typeof FIELDS)[number], string>
export interface ImportedAlbum extends AlbumFields { extra: Record<string, unknown> }
export interface Album extends ImportedAlbum { id: string; changedOnPhone: boolean }
export interface ArtistGroup { key: string; artist: string; albums: Album[] }
export function artistKey(artist: string): string
export function albumKey(a: Pick<AlbumFields, 'artist' | 'title'>): string
export function sortAlbums(albums: Album[]): Album[]        // returns a new array
export function groupByArtist(albums: Album[]): ArtistGroup[] // sorted
// search.ts
export function searchAlbums(albums: Album[], query: string): Album[]
// validate.ts
export type FormErrors = Partial<Record<keyof AlbumFields, string>>
export function validateAlbum(f: AlbumFields): FormErrors
export function findDuplicate(albums: Album[], f: AlbumFields, exceptId?: string): Album | undefined
```

- [ ] **Step 1: Set up git without publishing.** Write `.gitignore` with `node_modules`, `dist`, `test-results`, `playwright-report`, `.DS_Store` and `Vinyl_Record_Collection_*.json`. Then run `git init -b main` and `git remote add origin https://github.com/kuchunk/HoardHerder.git`. Run `git status --short`; the collection file must not appear. Do not push before Task 9.
- [ ] **Step 2: Scaffold** a strict TypeScript, React and Vite app by hand (the folder is not empty). Scripts: `dev`, `build` (`tsc --noEmit && vite build`), `preview`, `test` (`vitest run`), `e2e` (`playwright test`). Vitest uses jsdom and excludes `e2e/`. Commit the lockfile.
- [ ] **Step 3: Write failing tests.** `mk(partial)` is a helper in `tests/mk.ts` that returns an `Album` with blank defaults and a unique id.

```ts
test('same album despite case, spacing and apostrophe style', () => {
  expect(albumKey({ artist: 'Queen ', title: 'Greatest  Hits' })).toBe(albumKey({ artist: 'queen', title: 'greatest hits' }))
  expect(albumKey({ artist: 'Face to face', title: 'Don’t turn away' })).toBe(albumKey({ artist: 'Face to face', title: "Don't turn away" }))
})
test('different spellings stay separate', () =>
  expect(artistKey('Led Zepelin')).not.toBe(artistKey('Led Zeppelin')))
test('key does not confuse artist and title boundaries', () =>
  expect(albumKey({ artist: 'a b', title: 'c' })).not.toBe(albumKey({ artist: 'a', title: 'b c' })))
test('groups by artist then title, with The under T', () => {
  const g = groupByArtist([mk({ artist: 'The Cure', title: 'Wish' }), mk({ artist: 'Weezer', title: 'Spring' }),
    mk({ artist: 'the cure', title: 'Faith' }), mk({ artist: 'Sting', title: '57th & 9th' })])
  expect(g.map(x => x.albums.map(a => a.title))).toEqual([['57th & 9th'], ['Faith', 'Wish'], ['Spring']])
})
test.each([['acdc', 'AC/DC', 'Back in Black'], ['beyonce', 'Beyoncé', 'Lemonade'], ['cure wish', 'The Cure', 'Wish'], ['dont', 'X', 'Don’t']])(
  'search %s finds %s', (q, artist, title) => expect(searchAlbums([mk({ artist, title })], q)).toHaveLength(1))
test('blank search returns everything; no match returns nothing', () => {
  expect(searchAlbums([mk({ artist: 'Muse' })], '  ')).toHaveLength(1)
  expect(searchAlbums([mk({ artist: 'Muse' })], 'zzz')).toHaveLength(0)
})
test('form rules', () => {
  const ok = mk({ artist: 'A', title: 'B', year: '1977', rating: '4.5', image: 'https://x.test/a.jpg' })
  expect(validateAlbum(ok)).toEqual({})
  expect(validateAlbum({ ...ok, year: '', rating: '', image: '' })).toEqual({})
  expect(Object.keys(validateAlbum({ ...ok, artist: ' ', title: '', year: '77', rating: '4.2', image: 'javascript:x' })).sort())
    .toEqual(['artist', 'image', 'rating', 'title', 'year'])
  expect(validateAlbum({ ...ok, rating: '5.5' })).toHaveProperty('rating')
})
test('duplicate check ignores the album being edited', () => {
  const a = mk({ artist: 'Muse', title: 'The Resistance' })
  expect(findDuplicate([a], a)).toBe(a)
  expect(findDuplicate([a], a, a.id)).toBeUndefined()
})
```

- [ ] **Step 4:** Run `npm test`. Expected: FAIL, functions missing.
- [ ] **Step 5: Implement.** Keys: NFC, curly quotes to straight, trim, collapse spaces, lowercase; join artist and title with `\u0000`. Sort with `Intl.Collator('en', { sensitivity: 'base', numeric: true })`, breaking artist ties by `artistKey` so groups stay whole. A group shows its first album's spelling. Search: split the query on spaces, reduce each word to unaccented lowercase letters and digits, and require every word in the reduced artist or the reduced title. Images must be `http:` or `https:`.
- [ ] **Step 6:** Run `npm test && npm run build`. Expected: PASS and a `dist` folder.
- [ ] **Step 7:** Commit: `feat: set up project and album rules`.

### Task 2: Import and export rules

**Files:** Create `src/domain/importFile.ts`, `src/domain/exportFile.ts`, tests, and `tests/fixtures/sample-collection.json` (12 invented albums, 4 artists, two with numeric year and rating, image links on `https://covers.test/`).

**Interfaces, consumes:** Task 1 types and keys. **Produces:**

```ts
export interface ParsedFile {
  albums: ImportedAlbum[]
  skipped: { position: number; label: string }[]   // position counts from 1
  repeats: { artist: string; title: string }[]
}
export type ParseResult = { ok: true; file: ParsedFile } | { ok: false; message: string }
export function parseImport(text: string): ParseResult
export function planAppend(current: Album[], file: ParsedFile): { toAdd: ImportedAlbum[]; alreadyOwned: number }
export function planOverwrite(current: Album[], file: ParsedFile): { onlyOnPhone: Album[]; editedOnPhone: Album[] }
export function exportJson(albums: Album[]): string
export function exportFileName(date: Date): string   // local date
```

- [ ] **Step 1: Write failing tests.**

```ts
const parse = (v: unknown) => { const r = parseImport(JSON.stringify(v)); if (!r.ok) throw new Error(r.message); return r.file }
test('accepts numbers, trims, keeps unknown fields', () => {
  const [a] = parse([{ artist: 'Queen ', title: 'Hits', year: 1983, rating: 4.5, notes: 'x\n\n', label: 'EMI' }]).albums
  expect(a).toEqual({ artist: 'Queen', title: 'Hits', year: '1983', rating: '4.5', notes: 'x', genre: '', image: '', extra: { label: 'EMI' } })
})
test.each(['not json', '{}', '[1]', '[null]', '[]', '[{"artist":"A"}]', '[{"artist":"A","title":{}}]'])(
  'rejects %s', t => expect(parseImport(t).ok).toBe(false))
test('accepts a byte-order mark', () => expect(parseImport('\uFEFF[{"artist":"A","title":"B"}]').ok).toBe(true))
test('reports skipped and repeated entries; first copy wins', () => {
  const f = parse([{ artist: 'A', title: 'B', year: '1' }, { artist: 'a', title: 'b', year: '2' }, { artist: 'A' }])
  expect(f.albums.map(a => a.year)).toEqual(['1'])
  expect(f.repeats).toHaveLength(1)
  expect(f.skipped).toEqual([{ position: 3, label: 'A' }])
})
test('append adds only new albums', () => {
  const p = planAppend([mk({ artist: 'A', title: 'B' })], parse([{ artist: 'a ', title: 'B' }, { artist: 'A', title: 'C' }]))
  expect(p.toAdd.map(a => a.title)).toEqual(['C']); expect(p.alreadyOwned).toBe(1)
})
test('overwrite warns about phone-only albums and real phone edits', () => {
  const only = mk({ artist: 'A', title: 'Shop find', changedOnPhone: true })
  const edited = mk({ artist: 'A', title: 'B', notes: 'mine', changedOnPhone: true })
  const desktopEdit = mk({ artist: 'A', title: 'C', notes: 'old' })
  const p = planOverwrite([only, edited, desktopEdit], parse([{ artist: 'A', title: 'B' }, { artist: 'A', title: 'C', notes: 'new' }]))
  expect(p).toEqual({ onlyOnPhone: [only], editedOnPhone: [edited] })
})
test('a phone edit already present in the file gives no warning', () =>
  expect(planOverwrite([mk({ artist: 'A', title: 'B', notes: 'n', changedOnPhone: true })], parse([{ artist: 'A', title: 'B', notes: 'n' }])).editedOnPhone).toEqual([]))
test('export round-trips without bookkeeping', () => {
  const out = JSON.parse(exportJson([mk({ artist: 'A', title: 'B', extra: { label: 'EMI' } })]))
  expect(out).toEqual([{ artist: 'A', title: 'B', year: '', genre: '', image: '', notes: '', rating: '', label: 'EMI' }])
})
test('file name', () => expect(exportFileName(new Date(2027, 0, 5))).toBe('Vinyl_Record_Collection_2027-01-05.json'))
```

Also add `realFile.test.ts`: if a `Vinyl_Record_Collection_*.json` file exists in the project root, assert that parsing yields as many albums as the file has entries, none skipped or repeated, and that parse → export → parse is identical. Otherwise skip. Print no album data.

- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement.** Missing or null known fields become `''`; strings and numbers are accepted; any other type rejects the file and names the entry's position. Compare edits on the seven fields. Export uses `sortAlbums`. Messages: not JSON, `This file isn't valid JSON.`; wrong shape, `This file isn't a list of albums.`; nothing usable, `This file has no albums to import.`
- [ ] **Step 4:** Run `npm test`. Expected: PASS, with the real-file test run rather than skipped on the owner's Mac.
- [ ] **Step 5:** Commit: `feat: add import and export rules`.

### Task 3: Phone storage and covers

**Files:** Create `src/storage/store.ts`, `src/storage/covers.ts`, and tests using `fake-indexeddb`.

**Interfaces, consumes:** `Album`. **Produces:**

```ts
export interface StoredCover { url: string; type: string; bytes: ArrayBuffer }
export interface Store {
  listAlbums(): Promise<Album[]>
  putAlbum(a: Album): Promise<void>
  deleteAlbum(id: string): Promise<void>
  addAlbums(albums: Album[], importedAt: string): Promise<void>
  replaceAlbums(albums: Album[], importedAt: string): Promise<void>
  getMeta<T>(key: string): Promise<T | undefined>   // 'lastImport' | 'config'
  setMeta(key: string, value: unknown): Promise<void>
  getCover(url: string): Promise<StoredCover | undefined>
  putCover(c: StoredCover): Promise<void>
  coverUrls(): Promise<string[]>
  deleteCovers(urls: string[]): Promise<void>
}
export function openStore(name?: string): Promise<Store>  // default 'hoard-herder', version 1
// covers.ts
export interface CoverProgress { done: number; total: number; failed: number }
export function syncCovers(store: Store, albums: Album[], opts?: {
  signal?: AbortSignal; onProgress?: (p: CoverProgress) => void; fetchImpl?: typeof fetch; timeoutMs?: number
}): Promise<CoverProgress>
```

- [ ] **Step 1: Write failing tests** with these names and assertions:
  - `replaceAlbums swaps everything and records lastImport`: the list equals the new albums, and `getMeta('lastImport')` equals the given time.
  - `a failed replace leaves the old collection`: one new album contains a function in `extra`, which cannot be stored. The call rejects, and the old list and `lastImport` are unchanged.
  - `downloads only missing covers`: one cover stored and one missing gives one fetch.
  - `two albums sharing a link download once`.
  - `a failed cover does not stop the others`: a 404, a `text/html` reply and a network error among five links give `{ done: 5, total: 5, failed: 3 }`, with two stored.
  - `a hanging request times out`: `timeoutMs: 20` and a fetch that settles only on abort gives `failed: 1`.
  - `an interrupted download keeps finished covers and resumes`: abort after the first cover; a second run fetches only the rest.
  - `removes covers no album uses`.
  - `ignores blank and non-web links`: no fetch, `total: 0`.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement.** Object stores: `albums` (key `id`), `covers` (key `url`), `meta`. `addAlbums` and `replaceAlbums` write albums and `lastImport` in one transaction. `syncCovers` runs six downloads at once with a 20-second timeout, `mode: 'cors'` and `credentials: 'omit'`. It checks the signal before each write and before cleanup, and rethrows a storage write failure.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: store albums and covers on the phone`.

### Task 4: Editable configuration and theme

**Files:** Create `public/config/app.config.json`, `src/config/config.ts`, `src/config/fonts.ts`, `src/config/theme.ts`, and tests.

**Interfaces, consumes:** `Store.getMeta/setMeta('config')`. **Produces:**

```ts
export interface AppConfig {
  header: string; subHeader: string; description: string
  colors: { primary: string; secondary: string }
  fontColors: { primary: string; secondary: string }
  fontOptions: string[]; fonts: { primary: string; secondary: string }
}
export const DEFAULT_CONFIG: AppConfig
export function parseConfig(raw: unknown): AppConfig
export function cachedConfig(store: Store): Promise<AppConfig>   // cached copy or defaults
export function refreshConfig(store: Store, fetchImpl?: typeof fetch): Promise<AppConfig | undefined>
export const FONT_STACKS: Record<string, string>                 // fonts.ts
export function applyTheme(c: AppConfig, root: HTMLElement): void // theme.ts
```

`DEFAULT_CONFIG` and the JSON file both hold the spec's sample values exactly.

- [ ] **Step 1: Write failing tests:**
  - `parseConfig(null)` equals `DEFAULT_CONFIG`.
  - A config with `colors.primary: 'nvay'` keeps its valid header and uses the default primary color.
  - A font that is not in `fontOptions`, or not in `FONT_STACKS`, uses the default.
  - `subHeader: ''` stays blank.
  - `refreshConfig` with invalid JSON, a 404 or a rejected fetch returns `undefined` and leaves the cached copy unchanged.
  - A valid refresh is returned and cached.
  - `applyTheme` sets `--color-primary`, `--color-secondary`, `--text-primary`, `--text-secondary`, `--font-primary` and `--font-secondary`.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement.** Colors must be six-digit hex. Fetch `import.meta.env.BASE_URL + 'config/app.config.json'` with `cache: 'no-store'` and an 8-second timeout. Bundle Inter 400/600, Oswald 500, Merriweather 400/700 and Bebas Neue 400, Latin and Latin Extended subsets only. `System` maps to `system-ui, sans-serif`.
- [ ] **Step 4:** Run `npm test && npm run build`. Expected: PASS, with `woff2` files in `dist`.
- [ ] **Step 5:** Commit: `feat: add editable theme config`.

### Task 5: Browse and search screens

**Files:** Create `src/state/useCollection.ts`, `src/state/useCovers.ts`, `src/ui/App.tsx`, `CoversScreen.tsx`, `ListScreen.tsx`, `Cover.tsx`, `app.css`, and `App.test.tsx`. Modify `src/main.tsx`.

**Interfaces, consumes:** Tasks 1, 3 and 4. **Produces:**

```ts
export interface Collection {
  status: 'loading' | 'ready' | 'error'
  albums: Album[]; lastImport?: string
  save(f: AlbumFields, id?: string): Promise<Album>   // no id adds; sets changedOnPhone
  remove(id: string): Promise<void>
  append(items: ImportedAlbum[]): Promise<void>
  overwrite(file: ParsedFile): Promise<void>
}
export function useCollection(store: Store): Collection
export interface Covers { progress?: CoverProgress; running: boolean; revision: number; error?: string; retry(): void }
export function useCovers(store: Store, albums: Album[], ready: boolean): Covers
export function App(props: { store: Store }): JSX.Element
// Cover.tsx: reads the stored cover; re-reads when revision changes
export function Cover(props: { store: Store; album: Album; revision: number }): JSX.Element
```

- [ ] **Step 1: Write failing component tests** using a real store on `fake-indexeddb`:
  - `opens on Covers, grouped and ordered`: level-2 headings in order, each with its count; the Covers tab is selected.
  - `List starts closed and can open several artists`: buttons have `aria-expanded="false"`; opening two leaves both open and shows title and year.
  - `search carries across screens and opens matches`: type `cure`, switch to List, and The Cure is expanded and alone.
  - `no match`: shows `Not in your collection` and an `Add album` button.
  - `missing cover shows the title`.
  - `shows the collection while the network hangs`: `fetch` never settles, and albums still appear.
  - `empty collection`: shows an `Import collection` button.
  - `storage cannot open`: shows `Couldn't open your collection` and `Try again`, never the empty state.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement state.** `useCollection` writes to storage first and updates the screen only after success; rejections pass to the caller. `useCovers` syncs when albums change, when the phone comes online, and when the app becomes visible again; a new run aborts the previous one. Ask for `navigator.storage.persist()` after the first successful save or import.
- [ ] **Step 4: Implement screens** to match the spec's sketches. Header text scrolls away; search, tabs, `Add album` and `Menu` stay pinned below the iPhone safe area. Covers use three columns, square with `object-fit: contain`, and more columns above 700px. Artist sections use `content-visibility: auto`. `Cover` revokes its object URL on cleanup. Show cached config first, then apply the refreshed one. In Safari on iPhone outside the installed app, the empty state says `Add Hoard Herder to your Home Screen first, then import from there.`
- [ ] **Step 5:** Run `npm test && npm run build`. Expected: PASS.
- [ ] **Step 6:** Commit: `feat: add cover and list screens with search`.

### Task 6: Album details, add, edit and delete

**Files:** Create `src/ui/AlbumDetails.tsx`, `src/ui/AlbumForm.tsx`, and `AlbumForm.test.tsx`. Modify `src/ui/App.tsx`.

**Interfaces, consumes:** `Collection.save/remove`, `validateAlbum`, `findDuplicate`. **Produces:**

```ts
AlbumDetails(props: { album: Album; store: Store; revision: number; onEdit(): void; onDelete(): Promise<void>; onClose(): void })
AlbumForm(props: { initial?: Album; albums: Album[]; onSave(f: AlbumFields): Promise<void>; onOpenExisting(a: Album): void; onCancel(): void })
```

- [ ] **Step 1: Write failing tests:**
  - `tapping an album shows all its fields`.
  - `adding an album shows it under its artist`, and it is still there after remounting.
  - `editing keeps unknown fields`: `extra` is unchanged and `changedOnPhone` is true.
  - `delete asks first`: Cancel keeps the album; Delete removes it.
  - `a duplicate is blocked`: shows `You already have this album` and `Open it`, and `onSave` is not called.
  - `renaming only the capitalization of an album is allowed`.
  - `invalid fields show messages linked to their inputs`.
  - `a failed save keeps the text`: `onSave` rejects; the form stays open with its values and shows `Couldn't save. Your changes are still here.`
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement.** Save trims values. Rating is a select: blank, then 0 to 5 in half steps. Year uses the numeric keypad. Genre uses a `datalist` of existing genres. Disable Save while saving. Closing a form with changes asks before discarding them. Closing details returns to the same scroll position.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: add, edit and delete albums`.

### Task 7: Import, export and menu

**Files:** Create `src/ui/Menu.tsx`, `src/ui/ImportDialog.tsx`, `src/ui/shareFile.ts`, and tests. Modify `src/ui/App.tsx`.

**Interfaces, consumes:** Task 2 functions, `Collection.append/overwrite`, `Covers`. **Produces:**

```ts
export function shareFile(name: string, text: string): Promise<'shared' | 'cancelled' | 'downloaded'>
ImportDialog(props: { collection: Collection; onExport(): void; onClose(): void })
Menu(props: { collection: Collection; covers: Covers; onImport(): void; onExport(): void; onClose(): void })
```

- [ ] **Step 1: Write failing tests:**
  - `preview counts`: importing the sample file shows `12 albums`, and nothing is stored yet.
  - `a bad file shows its message and changes nothing`.
  - `skipped and repeated entries are listed`.
  - `append keeps phone changes`.
  - `overwrite warns with both lists`: names the phone-only and the edited album; offers `Export first`, `Continue` and `Cancel`. Cancel changes nothing.
  - `overwrite without phone changes asks one simple confirmation`.
  - `a failed import says nothing was changed`.
  - `shareFile`: uses the share sheet when `canShare` accepts the file; returns `cancelled` on `AbortError`; downloads when sharing is unavailable or fails otherwise.
  - `menu shows the count, last import date and failed covers`; `Retry missing covers` calls `retry`.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement.** The file input accepts `.json,application/json` and resets after each pick, so the same file can be chosen again. Build the export text from albums in memory and call `navigator.share` directly in the tap handler, because iOS refuses it after a delay. The MIME type is `application/json`. Cover progress shows as `Saving covers 40 of 184` in a status region that does not block the app.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: import and export the collection`.

### Task 8: Install, offline use and browser tests

**Files:** Create `public/icon.svg`, generated PNG icons, `src/ui/UpdateBar.tsx`, `playwright.config.ts`, `e2e/collection.spec.ts`, `e2e/offline.spec.ts`. Modify `vite.config.ts`, `index.html`, `src/ui/App.tsx`.

- [ ] **Step 1: Write failing browser tests** against `npm run build && npm run preview`. Serve `https://covers.test/` from a small local image with CORS allowed.
  - `collection.spec.ts`, WebKit with an iPhone profile and service workers blocked: import the sample, search, add, edit, delete, export and compare the file, reload and confirm the data remains.
  - `offline.spec.ts`, Chromium, because Playwright's service worker support is reliable there: import, wait for covers, go offline, open a new page, and confirm albums and covers show and that adding an album works.
- [ ] **Step 2:** Run `npm run e2e`. Expected: the offline test FAILS.
- [ ] **Step 3: Implement.** Configure `vite-plugin-pwa` with `registerType: 'prompt'`; precache HTML, JS, CSS, `woff2` and icons; exclude `config/app.config.json`. Manifest: name and short name `Hoard Herder`, `display: 'standalone'`, start URL and scope `/HoardHerder/`, icons at 192, 512 and 512 maskable. Add a 180px `apple-touch-icon` and `viewport-fit=cover`. `UpdateBar` shows `Update ready` and `Reload`; it never reloads by itself, so a half-filled form is safe.
- [ ] **Step 4:** Run `npm test && npm run e2e`. Expected: PASS.
- [ ] **Step 5: Look at it.** Import the real file at iPhone size, screenshot both screens, and fix layout faults. Keep screenshots out of git.
- [ ] **Step 6:** Commit: `feat: make the app installable and work offline`.

### Task 9: Publish and check on the iPhone

**Files:** Create `.github/workflows/deploy.yml` and `README.md`.

- [ ] **Step 1: Write the workflow.** On push to `main` and on manual run: `npm ci`, `npm test`, `npm run build`, then publish `dist`. Use `actions/checkout@v7`, `setup-node@v7` (Node 24), `configure-pages@v6`, `upload-pages-artifact@v5` and `deploy-pages@v5`, with `pages: write` and `id-token: write`.
- [ ] **Step 2: Write the README** for the owner: install, import, export, editing the config on GitHub, and the storage warnings from the spec. Say that config changes can take about ten minutes to appear.
- [ ] **Step 3: Check what will become public.** `git log --all --name-only --format= | sort -u` must not list a `Vinyl_Record_Collection_` file. Tell the owner which commit email will be visible.
- [ ] **Step 4: Owner:** make the repository public (or use a paid plan), and set Settings → Pages → Source to GitHub Actions.
- [ ] **Step 5:** Commit `docs: add owner guide and publishing`, then push `main` after the owner confirms Step 4. Expected: the workflow passes and the site URL loads.
- [ ] **Step 6: Owner, on the iPhone:**
  1. Open the site in Safari, then Share → Add to Home Screen.
  2. Open the installed app and import the real file from Files. The count is 184.
  3. Wait for covers to finish, then turn on airplane mode, close the app fully and reopen it. All covers show.
  4. Search, then add, edit and delete a test album.
  5. Export through the share sheet to Files.
  6. Edit `subHeader` on GitHub and confirm that it changes in the app.
- [ ] **Step 7:** Fix anything found, adding a test where one can catch it. Report any step not performed as not verified.
