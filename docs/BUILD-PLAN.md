# Build plan

The base is in place: accounts, pairing, the daily question, conversations, live updates, the offline queue, themes, the three frames, and the database for every section below. This plan splits the rest so that one thread can build each section at the same time as the others.

**Before any section starts, the base has to be on `main`.** Then sections 1 to 8 can all start together. Section 9 joins when two or three are merged. The review rounds come last.

## How a section works

- It lives in `src/sections/<name>/`. Its `index.tsx` exports `Component`, which the router loads for `/<name>/*`. Use `<Routes>` inside it for its own screens.
- It owns that folder, one data file `src/lib/<name>.ts`, its own new migrations and tests, and its own end-to-end file `tests/e2e/<name>.spec.ts`. Nothing else.
- Shared files (`src/ui`, `src/shell`, `src/design`, `src/exchange`, `src/lib` apart from your own file, `src/App.tsx`, existing migrations) are read-only by default. If you must change one, make it a small pull request of its own and merge it first, so the others get it.
- New component that two sections could use? Build it in your folder. Moving it to `src/ui` is a separate small pull request.
- One branch and one pull request per section, into `main`. Take in `main` before you ask for a review, and regenerate `src/lib/database.types.ts` instead of merging it by hand.
- New migrations need a timestamp later than every one on `main`. Only one thread at a time applies to the live project, after its pull request is approved: see [OPERATIONS.md](OPERATIONS.md).

A section is done when it works in all three frames, light and dark, by keyboard, offline and with reduced motion; its privacy rules are tested; it has an end-to-end test with two people; and `impeccable` critique and audit and `unslop-anything` have been run on it once.

## The sections

| # | Section | Owns | Needs from others |
|---|---|---|---|
| 1 | Talk | `sections/talk`, `src/exchange` | nothing |
| 2 | Explore and the library | `sections/explore`, content migrations | nothing |
| 3 | Repair | `sections/repair`, `src/lib/repair.ts` | nothing |
| 4 | Plans and calendar | `sections/plans`, `src/lib/plans.ts`, function `calendar-sync` | nothing |
| 5 | Us | `sections/us`, `src/lib/us.ts` | nothing |
| 6 | Settings and privacy | `sections/settings`, `src/lib/settings.ts` | nothing |
| 7 | Today | `sections/today` | shows entries from 3, 4 and 5 once they are merged |
| 8 | Native apps | `android/`, `desktop/`, `apps.yml` | nothing |
| 9 | Nudges | `src/lib/nudges.ts`, function `nudge` | 6 for the switches, 8 for Android |

### 1. Talk
Filters (your turn, new, waiting, passed), search, older conversations in pages. In an exchange: reactions, photo answers from the system picker (resize on the device, remove location data, queue the upload), voice answers up to 60 seconds with a waveform, delete an answer or message. **"Make it a plan"** on any answer or message: insert into `tasks` with `thread_id`, using a small dialog in this section.
Database ready: `reactions`, `answers.media_*`, bucket `media`, `messages`, `thread_reads`. The live project has never held a file, so test the storage rules first.
This section owns `src/exchange`, which Today and Explore also show. Keep its props stable.

### 2. Explore and the library
Browse by topic, packs, quizzes, "this or that", "most likely to", journeys (a pack a day). Results that show where the two match, both and neither included. Search. Suggestions of what to open next. Only show topics from `our_topics()`, and never say why one is missing.
Write the library: from 88 daily questions to at least 365, at least 12 packs and 3 journeys, spread over topic, depth, stage and living. Original writing only, nothing taken from Paired or another app. Unique ids, never reused. `most_likely` options mean "me" and "you" from the answering person's side: flip one side when comparing.
Database ready: `packs`, `prompts`, `open_thread`, `submit_answer`, `prompt_feedback`.

### 3. Repair
The flow in [USER-FLOWS.md](USER-FLOWS.md): safety check, two private sides, reveal, say it back, agree one step, look back later. Pause at any point. Steps come from `repairs.status`: `writing`, `listening`, `agreeing`, `settled`, `closed`.
The safety answers are never sent, stored or logged. If one calls for help, stop the shared flow without telling the partner and show help for the person's country, from a list with sources and a date checked. Calm design: no streaks, no celebration until a step is agreed, slower motion.
It must say that it is not therapy. The project's research asks for it to be tried with therapists before launch, so raise that with the project owner.
Database ready: `repairs`, `repair_sides`, `repair_steps`, `accept_step`.

### 4. Plans and calendar
Shared to-dos with an owner (one or both), a date and a check-in. Dates, yearly days, countdowns, next visit with both local times. A desktop week and month view; an agenda on a phone. **Find a time:** connect a private calendar link (`calendar_sources`), a scheduled Edge Function reads it and writes busy times only into `busy_blocks`, then the app suggests free evenings.
Fetching a link someone typed is a risk: https only, no private or internal addresses (check again after each redirect and after looking up the name), a size and time limit, and never put event titles in a log or a table.
Database ready: `tasks`, `events`, `calendar_sources`, `busy_blocks`.

### 5. Us
A timeline of memories with photos, wishes that become memories when ticked, the weekly check-in (closeness, energy, what went well, what you want more of) opened when both are done, and how it moved over the weeks for the two together. Never a chart that compares one person with the other.
Database ready: `memories`, `bucket_items`, `checkins`. Read the `dataviz` skill before drawing a chart.

### 6. Settings and privacy
Your name, shape, birthday. About the couple: since when, stage, together or apart, light or deep. Topics (say that turning one off is private). Theme. Export and delete: what is left from a past relationship (`my_past`, `delete_my_past`), delete the account (`delete_my_account`, also remove their files from `media`). Help requests with status. A keyboard shortcuts page. Notification switches for section 9.
Database ready: `topic_preferences`, `support_requests`, the functions above. Nobody can answer a help request yet except in the Supabase dashboard; say so in the pull request.

### 7. Today
The home screen as a whole: the question first, then only what needs you (your turn, a repair waiting, a to-do due, a check-in open, a countdown). The streak with its rest day. What to show when you are done for the day. A desktop layout that earns its width. Start with the question, streak and Talk; add the rest as those sections merge, reading their query hooks.

### 8. Native apps
Android: a widget for whose turn it is (no answer text on it), share sheet, predictive back, splash and status bar in both themes, app links tested on a phone, Play-ready bundle. Desktop: title bar that belongs to the app, tray or badge count, `yearn://` links, remembered window, installers for Windows, macOS and Linux tested on each. iPhone: "Add to Home Screen" help in the website.
The base APK was built and its signature checked, but it has not been run on a phone.

### 9. Nudges
Web push and Android push: your partner answered, your turn, a to-do due, a repair opened. No content in any notification, quiet hours in the person's own time zone, at most one reminder a day, each kind can be turned off. Needs a push service for Android (Firebase, free, a new account that the project owner has to approve).

## After the sections

The project owner asked for three review rounds, then a check of the logic, then a green light:

1. **Polish.** `impeccable` critique and polish on every screen, in every frame.
2. **Refine.** `impeccable` audit, `unslop-anything` review, real devices.
3. **Polish again** on what is left.
4. **Business logic.** Walk every flow in USER-FLOWS.md with two people, across time zones, midnight, unpairing in the middle, two devices for one person, and a dropped connection.
5. **Green light**, with a list of what was checked and what is still open.

One thread can run these in order. They touch every section, so start them only when all section pull requests are merged.
