# Filters: design

**Intent:** narrow what is shown by genre, decade and rating, on every tab and together with search.

**Rules**
- Three dropdowns under the tabs: Genre, Decade, Rating. Each takes one choice and applies at once.
- An album must match every filter that is set, plus the search.
- Genre: choices and counts come from the list being viewed. Capitals and spaces are ignored. Albums without one are under "No genre".
- Decade: only decades in the list being viewed.
- Rating: that rating or higher.
- An album without a plain four-digit year, or without a rating, is hidden while that filter is on.
- While a filter is on, a line shows how many albums match, with a **Clear** button. Filters reset when the app is closed.
- Import, export and menu counts ignore filters.

**Anti-goal:** the app must never say "Not in your collection" about an owned album that a filter is hiding. It says so, and offers to clear the filters. A search also reports how many matches are hidden. Adding an album the filters would hide clears them.

**Approaches**
1. **Dropdowns on the screen (chosen by the owner).** One step to change, and the current choices are always visible. They take one row of the screen.
2. **A filter panel, built first and replaced.** It allowed several genres and exact year ranges, but took more steps.
