# Build plan

Sections 1 to 7 are built: Talk, Explore, Repair, Plans, Us, Settings and Today. Left to do are native apps (8), nudges (9), and then the review rounds.

## How a section works

- It lives in `src/sections/<name>/`. Its `index.tsx` exports `Component`, which the router loads for `/<name>/*`. Use `<Routes>` inside it for its own screens.
- It owns that folder, one data file `src/lib/<name>.ts`, its own new migrations and tests, and its own end-to-end file `tests/e2e/<name>.spec.ts`. Nothing else.
- Shared files (`src/ui`, `src/shell`, `src/design`, `src/exchange`, `src/lib` apart from your own file, `src/App.tsx`, existing migrations) are read-only by default. If you must change one, make it a small pull request of its own and merge it first, so the others get it.
- New component that two sections could use? Build it in your folder. Moving it to `src/ui` is a separate small pull request.
- One branch and one pull request per section, into `main`. Take in `main` before you ask for a review, and regenerate `src/lib/database.types.ts` instead of merging it by hand.
- New migrations need a timestamp later than every one on `main`. Only one thread at a time applies to the live project, after its pull request is approved: see [OPERATIONS.md](OPERATIONS.md).

A section is done when it works in all three frames, light and dark, by keyboard, offline and with reduced motion; its privacy rules are tested; it has an end-to-end test with two people; and `impeccable` critique and audit and `unslop-anything` have been run on it once.

## The sections

| # | Section | Owns | State |
|---|---|---|---|
| 1 | Talk | `sections/talk`, `src/exchange` | built |
| 2 | Explore and the library | `sections/explore`, content migrations | built |
| 3 | Repair | `sections/repair`, `src/lib/repair.ts` | built |
| 4 | Plans and calendar | `sections/plans`, `src/lib/plans.ts`, function `calendar-sync` | built |
| 5 | Us | `sections/us`, `src/lib/us.ts` | built |
| 6 | Settings and privacy | `sections/settings`, `src/lib/account.ts`, `src/lib/export.ts` | built |
| 7 | Today | `sections/today`, `src/lib/needs.ts` | built |
| 8 | Native apps | `android/`, `desktop/`, `apps.yml` | the apps build and install; the extras below are next |
| 9 | Nudges | `src/lib/nudges.ts`, function `nudge` | next, needs a push service |

### Rules inside the built sections

- **Talk.** Search runs in the database as the person asking (`search_talk`), so a locked answer cannot be found, and what was typed never appears in a web address. `src/exchange` is shown by Talk, Today and Explore: keep its props stable.
- **Explore.** Games open all at once (`open_pack`). A journey opens a step when both have answered the one before, and `open_thread` enforces it. `most_likely` options mean "me" and "you" from the answering person's side, so one side is flipped to compare. Only topics from `our_topics()` show, and nothing says why one is missing. New questions are original writing with new ids.
- **Repair.** The database moves it from step to step, never the client. The safety questions are never sent, stored or logged. Helplines are in `src/sections/repair/help.ts` with a source and the date they were checked (2026-12-24): check them again before every release. It says that it is not therapy. It should be tried with therapists before a public launch.
- **Plans.** `calendar-sync` reads private calendar links and saves busy times, nothing else. It only opens known calendar hosts over https.
- **Us.** A check-in opens when both have done that week, and is then set. The trend is for the two together. Never chart one person against the other.
- **Pairing.** Someone with things of their own chooses on the join screen: bring them (`accept_invite` with `p_bring`) or leave them. There is no default, because what a person wrote alone may not be about the one they are joining. A photo that comes along stays in its old folder, so anything that deletes files asks `my_files()` and never goes by folder.
- **The daily question can change while someone writes.** Every answer and draft carries the id of its question, and the database refuses an answer to a question that has been swapped.
- **Settings.** Deleting removes the files as well as the rows. Help requests are read and answered in the Supabase dashboard: see [OPERATIONS.md](OPERATIONS.md).
- **Today.** `needs()` in `src/lib/needs.ts` decides what is shown, and in what order.

### 8. Native apps
Android: a widget for whose turn it is (no answer text on it), share sheet, predictive back, splash and status bar in both themes, app links tested on a phone, Play-ready bundle. Desktop: title bar that belongs to the app, tray or badge count, `yearn://` links, remembered window, installers for Windows, macOS and Linux tested on each. iPhone: "Add to Home Screen" help in the website.
The APK is built and its signature checked, but it has not been run on a phone.

### 9. Nudges
Web push and Android push: your partner answered, your turn, a to-do due, a repair opened. No content in any notification, quiet hours in the person's own time zone, at most one reminder a day, each kind can be turned off. The switches go in Settings. Needs a push service for Android (Firebase, free, a new account that the project owner has to approve).

## After the sections

The project owner asked for three review rounds, then a check of the logic, then a green light:

1. **Polish.** `impeccable` critique and polish on every screen, in every frame.
2. **Refine.** `impeccable` audit, `unslop-anything` review, real devices.
3. **Polish again** on what is left.
4. **Business logic.** Walk every flow in USER-FLOWS.md with two people, across time zones, midnight, unpairing in the middle, two devices for one person, and a dropped connection.
5. **Green light**, with a list of what was checked and what is still open.

All five have been run once, on 24 December 2026, except on real devices: the browser frames were used instead. The walk through the flows is in `tests/e2e/edges.spec.ts` and `supabase/tests/logic.test.sql`. Section 8 needs its own pass on a phone, on Windows and on a Mac.
