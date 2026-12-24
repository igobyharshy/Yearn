# Yearn

A shared space for two people: one question a day, conversations that show whose turn it is, plans that happen, and a calmer way through arguments. One codebase makes the website, the Android app and the desktop app.

- Live site: https://yearn-couples.vercel.app
- What it does and why: [PRODUCT.md](PRODUCT.md), [docs/USER-FLOWS.md](docs/USER-FLOWS.md)
- How it looks and moves: [DESIGN.md](DESIGN.md)
- What is built and what is next: [docs/BUILD-PLAN.md](docs/BUILD-PLAN.md)
- Running, releasing and the known limits: [docs/OPERATIONS.md](docs/OPERATIONS.md)

## Run it

You need Node 24 and Docker.

```sh
npm ci
npm run db:start     # a local Supabase with the schema and the question library
npm run dev          # http://127.0.0.1:5173, talking to the local Supabase
```

## Check it

```sh
npm run check        # types, lint, unit tests
npm run test:db      # who can read what, tested in the database
npm run test:e2e     # two people in two browsers: pair, answer, talk, go offline, unpair
```

## Build the apps

```sh
npm run build          # website, in dist/
npm run android:apk    # android/app/build/outputs/apk/release/ (needs JDK 21 and the Android SDK)
npm run desktop:dev    # the desktop app in a window
npm run desktop:build  # installers, in release/
```
