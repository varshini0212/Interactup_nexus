# InteractUp: initiatives, projects, events

## Connect
1. In the shared Supabase project, open SQL Editor and run `schema.sql` once.
2. Put the three JS files in the same folder as `interactup-landing.html`.
3. Member 1 must expose their existing client, once, where they create it:
   `window.supabaseClient = <their client variable>;`
   (Use this name: `window.supabase` is the CDN library itself.)
4. Add these just before `</body>`, after the existing inline script and after Member 1's scripts:

```html
<!-- Member 1: Supabase library, config and auth scripts stay above -->
<script defer src="initiatives.js"></script>
<script defer src="projects.js"></script>
<script defer src="events.js"></script>
```
If Member 1's script is a normal file, it must come first. If it is `type="module"` or `defer`, keeping it above these tags is enough.
Keep the existing inline script: its cards act as a fallback and its tab listeners do the filtering.

## IDs, selectors and listeners
The page has no IDs for the project or event lists, so the code uses classes. No HTML edits are needed for them.

| Element | Selector | Listener |
|---|---|---|
| Initiative grid | `#grid` | `click`, delegated to `button.iu-action` (Join initiative) |
| Category tabs | `.tab[data-f]` | existing `click` in the HTML; no new one |
| Project list | `#opportunities .proj-list` | `click`, delegated to `button.iu-action` (Apply now) |
| Event list | `.comp-list` | `click`, delegated to `button.iu-action` (Register) |

The buttons are created by JavaScript and carry `data-id` (the database row ID). Status messages (`.iu-status`) are created too.
Login state is followed through `auth.onAuthStateChange`. Logged-out clicks go to `#login`, which Member 1's UI should handle.

## Test
Serve the folder (`npx serve .`), not `file://`.

1. Logged out: 13 initiatives, 6 projects, 4 events appear.
2. Tabs: All 13, Soft Skills 2, Careers 4, Execution 3, Community 4.
3. Logged out, click Join / Apply / Register: "Please log in first."
4. Log in with Member 1's flow and repeat: each button changes to Joined / Applied / Registered.
5. Refresh: those states remain. Log out: buttons reset.
6. Duplicates: open two tabs, register in one, then click the same button in the other: "You are already registered." The table still has one row.
7. Second user: sees none of the first user's states.
8. Set a project's `status` to `closed` or an event's `starts_at` to a past date: it disappears after refresh.
9. Errors: in DevTools, set the network to Offline and click a button: an error appears and the button can be retried.

## Before launch
- Event dates in the seed are placeholders (14 to 35 days after you run the SQL). Replace them in Table Editor.
- The six projects and four events were seeded from the page text; confirm they are real offerings.
- Managing records and reviewing applications is done in the Supabase dashboard; there is no admin UI.
