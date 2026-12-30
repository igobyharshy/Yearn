# Operations

## Where things run

| What | Where |
|---|---|
| Website | Vercel project `yearn-couples`, https://yearn-couples.vercel.app. A push to `main` publishes it. Open pages move to the new version by themselves: see `src/lib/fresh.ts` |
| Data, sign-in, live updates, files | Supabase project `yearn` (`qtfbhtuoyppmbwfwyrwl`, Mumbai), free plan |
| Android app | GitHub Actions workflow "Android release". A new version on `main` is offered in the app: see "Releasing the Android app" |
| Desktop apps | GitHub Actions workflow "Apps", started by hand or by a `v*` tag |

The Supabase address and publishable key in `src/lib/config.ts` are public by design. The database decides who can read what. The service key is never in this repository or in the apps.

## Known limits, to settle before a public launch

1. **Email addresses are not checked.** Supabase's built-in mailer only reaches the project's own team, so sign-up goes through the `sign-up` function, which creates a confirmed account straight away. Anyone can sign up with an address that is not theirs.
2. **No password reset by email**, for the same reason. For a test, someone with dashboard access can set a new password under Authentication, Users.
   To fix both: add an email provider under Authentication, Emails, SMTP. Then turn on "Confirm email", replace the call to `sign-up` with `supabase.auth.signUp`, add the reset screens and delete the function.
3. **The free Supabase plan pauses a project after about a week without use** and has no backups to restore from. Open the dashboard to wake it. Move to a paid plan before real couples depend on it.
4. **Phones with Android 12 or older still trust the old test key**, which is in this repository, because Android only takes the move to a new key seriously from version 13 on. The app only gets updates from the updates repository, so someone would need that as well. A Play Store release cannot update itself this way: Google forbids it, and `hasUpdates` has to be off in that build.
5. **Desktop builds are not signed**, so Windows and macOS warn on first open.
6. **People who run the Supabase project can read answers** in the database. They are encrypted on the way and on disk, not end to end. Do not promise more than that.
7. **Notifications on Android need a Firebase project**, which belongs to the project owner: see "Notifications" below. In the browser they work without it. The desktop app has none.

## Looking after it

- **Help requests** land in the table `support_requests`. Answer in the dashboard: write `reply`, set `status` to `answered` and fill in `replied_at`. The person sees both in Settings, Help.
- **Calendars** are read by the Edge Function `calendar-sync` when someone opens Plans and the last reading is over six hours old. A problem shows as a code in `calendar_sources.last_error`, never with anything from the calendar.
- **Helplines** in Repair go out of date. Check `src/sections/repair/help.ts` against its sources before each release.

## Notifications

The database asks the Edge Function `nudge` to send what is due. It knows where the function is from one row, set once by hand in each project (the local one is set by `supabase/seed.sql`):

```sql
update private.nudge_service set url = 'https://qtfbhtuoyppmbwfwyrwl.supabase.co/functions/v1/nudge';
```

- **To stop all notifications**, set `url` to null. Nothing is lost that people cannot see in the app.
- **The keys for browsers** are made by the function the first time it runs, and stay in `private.nudge_service`. Do not change them: every browser would have to turn notifications on again, which happens by itself the next time each person opens Yearn.
- **Android** needs two things from the Firebase console, for the Android app `app.yearn.couples`. `google-services.json` goes in `android/app/` and is not a secret. The private key of a service account goes in the Edge Function secret `FCM_SERVICE_ACCOUNT`, as the whole text of the JSON file, and nowhere else.
- **Is Android set up?** This asks Firebase to look at a message without sending it. A few seconds later, `content` in `net._http_response` says `ready`, or what is wrong. It never shows the secret:
  ```sql
  select net.http_post(url := url, body := '{"check": true}'::jsonb, headers := jsonb_build_object('Content-Type', 'application/json', 'x-nudge-key', key)) from private.nudge_service;
  ```
- **Is it working?** `select status_code, content from net._http_response order by id desc limit 5` shows how many were sent, gone and failed. It never shows to whom or what.

## Releasing the Android app

1. Raise `version` in `package.json` (and in `package-lock.json`: `npm version 0.5.0 --no-git-tag-version` does both). Every part stays under 100. This is the only place the version is written.
2. Merge to `main`. The workflow "Android release" builds the app, signs it and puts it in the public repository [yearn-updates](https://github.com/igobyharshy/yearn-updates), which holds nothing else.
3. Phones find it the next time Yearn is opened, at most every three hours, or at once with "Check" in Settings, Version.

A merge that leaves the version alone changes the website and nothing on phones.

- **`YEARN_KEY_PASSWORD`** (a secret of this repository) opens the signing key in `android/signing/yearn.p12`. The project owner keeps the password somewhere safe as well: GitHub never shows it again, and without it nobody can update Yearn without uninstalling it first. Never replace the key.
- **`UPDATES_TOKEN`** (a secret of this repository) may write to `yearn-updates` and nothing else. It expires. The release then fails at "Publish" until there is a new one, and phones keep the version they have.
- **To take a version back**, release the old code under a higher version. Android never goes down.
- The workflow "Android update test" updates the real app on two emulators. To run it on one of your own: `bash scripts/test-update-build.sh updates && node scripts/test-update.mjs updates`.

## Changing the database

1. `npx supabase migration new <name>`, write the SQL, `npm run db:reset`.
2. Add tests to `supabase/tests` for anything that decides who can read or write. Run `npm run test:db`.
3. Update the types: `npx supabase gen types typescript --local --schema public > src/lib/database.types.ts`.
4. Apply it to the live project only after the pull request is approved, and before the website that needs it is published. Migration file names must match the versions the live project lists.

A window that was open before a release goes on calling the database the old way until it is reloaded. Give a new parameter a default, and only ever add columns to what a function returns.

Never change a migration that has been applied. Never delete or renumber a prompt: couples' conversations point at its id.

## Testing the live site

`YEARN_URL=https://yearn-couples.vercel.app npm run test:e2e -- --timeout 120000` makes throwaway accounts named `e2e-…@example.com` and deletes them again. A run that fails halfway leaves some behind; they are safe to delete under Authentication, Users.
