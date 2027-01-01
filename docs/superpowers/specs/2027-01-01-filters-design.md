# Filters: design

**Intent:** narrow what is shown by genre, year and rating, on every tab and together with search.

**Rules**
- An album must match every filter that is set, plus the search.
- Genre: any of the chosen genres. Choices come from the list being viewed. Capitals and spaces are ignored. Albums without one are under "No genre".
- Year: from and to, either may be blank. Decade buttons fill in both. A reversed range is read the right way round.
- Rating: that rating or higher.
- An album without a plain four-digit year, or without a rating, is hidden while that filter is on.
- Changes apply with the **Show** button; closing the panel any other way keeps the previous filters.
- Active filters stay visible under the tabs with a **Clear** button. They reset when the app is closed.
- Import, export and menu counts ignore filters.

**Anti-goal:** the app must never say "Not in your collection" about an owned album that a filter is hiding. It says so, and offers to clear the filters. A search also reports how many matches are hidden. Adding an album the filters would hide clears them.

**Approaches**
1. **A filter panel (chosen).** Room for all three, and one glance shows what is on.
2. **Dropdowns always on screen.** Faster to reach, but they take a row of a small screen from the covers.
3. **Search words such as `year:1984`.** No new screen, but nobody would discover it.
