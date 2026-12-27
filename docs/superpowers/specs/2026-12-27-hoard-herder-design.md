# Hoard Herder: design

Status: awaiting approval. Items marked **(my call)** were chosen by Claude, not requested by the owner.

## Intent

The owner wants to see their vinyl collection on their iPhone while shopping at a record store. The app has to answer "do I already own this?" quickly, even with weak or no signal.

A separate desktop app is the source of the collection JSON. The phone carries a copy, can change it, and can export it as a backup.

## Goals

- Installs on an iPhone Home Screen without an Apple developer license.
- Fully usable offline after the first import, covers included.
- Browse by cover (default screen) or by artist list, and search both.
- Add, edit and delete albums on the phone.
- Import JSON by Append or Overwrite. Export JSON in the same format.
- Text, colors and fonts come from an editable JSON file.

## Non-goals for this version

- A backend, accounts, or automatic sync with the desktop app
- A desktop (Electron) build, or collectibles other than albums
- Cleaning up spellings in the data; the owner will do this offline
- Barcode scanning, price lookup, or taking cover photos
- Editing the theme inside the app

## Anti-goals

- An album added in the shop disappears without warning.
- The app shows a blank screen or missing collection because there is no signal.
- The collection becomes publicly readable on the web.

## Approaches considered

1. **Phone-only PWA with file import (chosen by the owner).** Simple, private and offline. The owner imports again when the desktop file changes.
2. **PWA that pulls the collection from a web address.** No file handling, but the collection sits online and phone changes can conflict with it.
3. **Native app installed with a free Apple ID.** Most native, but stops working after 7 days unless reinstalled from a Mac.

## Data

The import file is a JSON array of objects with seven fields: `artist`, `title`, `year`, `genre`, `image`, `notes`, `rating`. The current file has 184 albums. Four store `year` and `rating` as numbers; the rest use strings.

- Import accepts strings or numbers. The app stores and exports strings, matching most of the file. **(my call)**
- Leading and trailing spaces are trimmed on import. Spelling and capitalization are never changed. **(my call)**
- Unknown extra fields are kept and exported again, so a newer desktop file loses nothing. **(my call)**
- `artist` and `title` are required. Everything else may be blank.
- **Identity:** two albums are the same if artist and title match after trimming, collapsing repeated spaces and ignoring case. Artists are grouped by the same rule.
- Internal bookkeeping (id, "changed on phone" flag) is never exported.

## Screens

Header, sub-header and description appear at the top of both main screens and scroll away. Search and the Covers/List switch stay pinned.

### Covers (default)

```
 Hoard Herder
 My vinyl collection
 [ Search artist or album      ]
 [ COVERS ] [ List ]      [+] [...]
 =================================
  BILLY IDOL                    4
 =================================
  [cover]    [cover]    [cover]
  Billy      Rebel      Vital
  Idol       Yell       Idol
  [cover]
  Whiplash
  Smile
```

- Ordered by artist, then album title, ignoring case. "The Cure" sorts under T. **(my call)**
- Each artist has a full-width header with an album count. The count is **(my call)**.
- Three thumbnails per row on an iPhone. **(my call)**
- A missing cover shows a placeholder containing the album title.

### List

```
  v Billy Idol                  4
      Billy Idol             2017
      Rebel Yell             2024
      Vital Idol             1987
      Whiplash Smile         1986
  > Black Sabbath               2
```

- Accordion of artists, all closed at first. More than one can be open. **(my call)**

### Search

Filters as you type on artist and title, ignoring case, accents and punctuation, so "acdc" finds "AC/DC". Matching artists open automatically in List. No matches shows "Not in your collection" and an Add button. Search text carries over when switching screens.

### Album details

Tapping an album opens its large cover and all fields, with Edit and Delete. Delete asks for confirmation.

### Add and Edit

One form for all seven fields. Year is blank or four digits. Rating is blank or 0 to 5 in half steps. Genre is free text with suggestions from the collection. Image is a web link. Saving an artist and title that already exist is blocked, with a link to the existing album.

### Menu (...)

Import, Export, Retry missing covers, and the album count with the last import date.

## Import

1. Pick a `.json` file from the iPhone's Files app.
2. The app checks the whole file before changing anything. A file that is not a JSON array of objects is rejected with a plain message.
3. Entries without an artist or title are skipped. When the file repeats an album, the first copy wins. Both are listed in the preview.
4. A preview shows the counts, then offers Append or Overwrite.
   - **Append** adds only albums not already on the phone. Existing albums stay untouched.
   - **Overwrite** replaces the whole collection. Albums deleted on the phone return if they are in the file.
5. Before Overwrite, a warning lists albums on the phone that are not in the file, and albums edited on the phone whose details differ from the file. It offers Export first, then Continue or Cancel. If neither list has entries, a simple confirmation is enough.
6. The collection changes in a single transaction: all of it or none of it.
7. Covers then download with visible progress. The app is usable meanwhile.

## Export

Creates `Vinyl_Record_Collection_YYYY-MM-DD.json`, an array in the import format in display order, and opens the iPhone share sheet. If file sharing is unavailable, it downloads the file instead.

## Covers

Covers are downloaded and stored on the phone by image link. A check on 2026-12-27 found that all 184 load, total 9.1 MB, and allow cross-origin download, which saving them requires. Failed downloads retry when the app next opens online. Covers no album uses are removed.

## Configuration

`config/app.config.json` is hosted with the app:

```json
{
  "header": "Hoard Herder",
  "subHeader": "My vinyl collection",
  "description": "",
  "colors": { "primary": "#1F2A44", "secondary": "#D9822B" },
  "fontColors": { "primary": "#1A1A1A", "secondary": "#FFFFFF" },
  "fontOptions": ["System", "Inter", "Oswald", "Merriweather", "Bebas Neue"],
  "fonts": { "primary": "Inter", "secondary": "Oswald" }
}
```

- Primary color: artist headers and main buttons. Secondary color: accents and the selected tab.
- Primary font: body text. Secondary font: headings.
- Primary font color: text on the page background. Secondary font color: text on primary-colored areas.
- `fontOptions` lists the fonts shipped with the app, so they work offline. Adding another also needs its font file.
- The app fetches this file when online and keeps the last valid copy. Missing or invalid values fall back to defaults, so a typo cannot break the app.

The values above are starting points **(my call)**.

## How it is built

- React, TypeScript and Vite, with a service worker for offline use. No backend.
- Albums and covers live in IndexedDB on the phone. The app requests persistent storage.
- Storage, import/export rules and screens are separate modules. This leaves room for Electron and other collectibles without building either now.
- **Hosting (my call):** GitHub Pages, because the config can be edited in the browser and the site republishes itself. On a free account the repository is public, so the collection JSON must be excluded from it. Any static HTTPS host also works.

## Constraints to tell the owner

- Import inside the installed Home Screen app. Safari keeps separate storage.
- Settle the web address before loading real data. Phone storage is tied to it, so changing hosts later means export, reinstall and import.
- Deleting the app from the Home Screen deletes the collection on it. Export is the backup.

## Checks before calling it done

- Automated tests for matching, import, overwrite warnings, export round trip and config fallback.
- Automated browser tests of both screens, search, add/edit/delete and offline launch.
- The real 184-album file imports, exports and re-imports with no loss.
- On the owner's iPhone: install, import from Files, export through the share sheet, then airplane mode with all covers visible.

## Left to the builder

Component structure, library choices, exact spacing, icon artwork and message wording, provided the screens are readable one-handed and accessible (labels, contrast, tap targets of at least 44 points).
