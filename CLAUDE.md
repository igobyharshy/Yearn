# Yearn

A couples app: React 19, TypeScript, Vite, Supabase. One codebase for web (Vercel), Android (Capacitor) and desktop (Electron).

Read before building: `PRODUCT.md`, `DESIGN.md`, `docs/BUILD-PLAN.md` (your section, what it owns, what it must not touch). Read `docs/OPERATIONS.md` before touching the database or a release.

## Commands

- `npm run db:start` then `npm run dev`. Dev always talks to the local Supabase, never the live one.
- `npm run check` (types, lint, unit), `npm run test:db`, `npm run test:e2e`.

## Rules that are easy to break

- **Answers are sensitive.** No content in logs, errors, analytics, notifications or URLs. Safety answers in Repair never leave the device.
- **Privacy lives in the database**, not the screen. New tables need row level security, grants by column, and a test in `supabase/tests`. Hang content off `couples`, never off a pair of user ids.
- **Whose turn and what is new come from `inbox()` only.** Do not work them out again in the client.
- **Writes a person would hate to lose go through `src/lib/outbox.ts`**, with an id made on the device.
- **Query keys are `[area, coupleId, …]`** with an area from `src/lib/query.ts`. Live updates and unpairing depend on it. A new area needs a pulse trigger.
- **Check every screen in all three frames**, light and dark, with reduced motion and with the network off. A query that may have no data needs `problemOf(query)`, or it shows a skeleton forever offline.
- Colours, corners and springs come from tokens. Components come from `@/ui`.
- Interface text follows "Words" in `PRODUCT.md`.
