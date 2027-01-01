# Hoard Herder

A vinyl collection that lives on your iPhone and works with no signal.

App: https://kuchunk.github.io/HoardHerder/

## Install on an iPhone

1. Open the app's address in Safari.
2. Tap Share, then **Add to Home Screen**.
3. Open Hoard Herder from the Home Screen. Import there, not in Safari: the two keep separate copies.

## Import

1. Put your collection's JSON file on the iPhone with AirDrop or iCloud Drive, saved in Files.
2. In the app, tap **⋯**, then **Import**, then **Choose a file**.
3. Pick one:
   - **Append** adds only albums you don't have. Nothing already on the phone changes.
   - **Overwrite all** replaces the collection. If that would lose albums or edits made on the phone, the app lists them and offers an export first.
4. Stay online until the covers finish saving. If you leave early, the rest are saved next time.

Two albums are the same if artist and title match, ignoring capitals, extra spaces and apostrophe style.

## Filter

Tap **Filters** next to the search box to show or hide the genre, decade and rating dropdowns. Hiding them leaves your filters on. They work on every tab and together with search. Tap **Clear** to turn them all off; they also reset when you close the app. Rating is an exact match. Exports always include everything.

## Wish list

The **Wish List** tab keeps albums you want but don't have yet. Tap **+** there to add one. When you buy it, open it and tap **Purchased**: it moves to your collection with all its details.

Searching your collection also shows matches from your wish list, and the other way around. Importing never changes the wish list.

**The wish list is not included in exports. Deleting the app deletes it for good.**

## Back up

Tap **⋯**, then **Export**. The file uses the same format as the import.

**Your collection exists only on your phone. Deleting the app deletes it.** Changing the app's web address also starts with an empty collection, so export first.

## Change the text, colors and fonts

Edit [`public/config/app.config.json`](public/config/app.config.json) on GitHub and commit the change. The app picks it up the next time it opens online, usually within ten minutes.

| Setting | What it changes |
|---|---|
| `header`, `subHeader`, `description` | Text at the top. Use `""` to hide the last two. |
| `colors.primary` | Artist headers and main buttons |
| `colors.secondary` | The title at the top, accents and the selected tab |
| `colors.background` | Page background. Lists and forms use a shade of it. |
| `fontColors.primary` | Text on the page background |
| `fontColors.secondary` | Text on the primary color |
| `fonts.primary`, `fonts.secondary` | Body text and headings. Choose from `fontOptions`. |

Colors are six-digit codes such as `#1F2A44`. A mistake can't break the app: it uses the default for a bad value, or your last good settings if the file can't be read.

The name under the Home Screen icon is set when the app is built, in `vite.config.ts` and `index.html`.

## Develop

Needs Node 24.

```sh
npm ci
npm run dev                      # run locally
npm test                         # unit tests
npx playwright install webkit chromium
npm run build && npm run e2e     # browser tests on the built app
```

Before the first publish, on GitHub: make the repository public (or use a paid plan), then set **Settings → Pages → Source** to **GitHub Actions**.

Pushing to `main` then tests, builds and publishes the app. Git ignores collection files named `Vinyl_Record_Collection_*.json`. Never add one to this repository.
