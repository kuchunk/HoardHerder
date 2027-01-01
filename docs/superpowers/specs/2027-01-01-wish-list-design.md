# Wish list: design

**Intent:** track albums the owner wants but does not have yet, mainly while shopping, and turn a wish into an owned album once bought.

**Goals**
- A separate Wish List tab with the same seven fields, covers, search, details, editing and deleting as the collection.
- A **Purchased** button that moves the album to the collection with all its fields, then shows it there.
- A search in one list also shows matches from the other, so a shopper sees "not owned, but wanted".

**Non-goals:** the owner decided the wish list is not backed up, imported or exported.

**Rules**
- Importing a collection, including Overwrite, never changes the wish list.
- An album already owned, or already wished for, cannot be added to the wish list. The app offers to open the existing one.
- If a wished album becomes owned another way, its details say so and offer to remove the wish.
- Moving an album is one storage transaction: it is never lost or in both lists.
- Updating the app keeps the existing collection.

**Approaches**
1. **A separate list in phone storage (chosen).** The collection and its file format stay untouched.
2. **A "wish" marker on each album.** Less code, but every import, export, count and duplicate check must filter it, and a wish could leak into the desktop app as an owned album.

**Accepted risk:** deleting the app loses the wish list, with no way to restore it.
