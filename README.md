# Lock

Workouts, food, study, calendar and your day, on your phone. Most things take one tap.

**Two ways to use it.** Simple shows one thing at a time, and you can pick any other. Full puts the whole day on one scroll. Switch at the top of Today.

**Make it yours.** In Settings: theme, color, text size, pounds or kilos, what Today shows and in what order, and which sections sit in the app bar. Log workouts with a number pad, one button or a checklist. Change the length, the rest and your week, or add your own exercises.

**Gym.** Pick where you are and the workout changes to what that gym has, for the same muscles. The weight is already set. Type how many reps you did and it saves. A body shows what you are working.

**Motivation.** One line when you need it, for training, study, food, sleep and the rest. Pick kind, straight or tough, and add your own reason. Or turn it off.

**Workout first.** Your iPhone can keep Instagram and TikTok shut until the workout is saved. It uses Apple's Shortcuts app, takes a few minutes to set up and needs a free account. Rest days and days off never lock. Or do push-ups: each one opens them for a minute, counted by the camera on your phone or by touch.

**Form check.** Film a squat, deadlift, push-up, press, curl or pull-up from the side. Your phone counts the reps and says what to fix. The video never leaves the phone, and it is free. It cannot see everything, and it says so.

**Food.** Take a photo or search 8,000 foods. See calories, macros and 24 other nutrients. Supplements count too.

**Study.** One tap starts a timer for a class. To-dos show up when they are due.

**Calendar.** Classes, workouts and everything else. Move one, or that one and all later ones.

**Any gym.** Add yours, say what it has, and every workout fits it. Four Chicago gyms are already looked up.

**At home.** Cannot make the gym? The same muscles with bars, one dumbbell, or nothing.

**Sore?** Tap where it hurts for a few easy moves. If today would train it, the app offers a day that does not.

**Today.** Swipe the week for any earlier day. What is next, water, sleep, weight, habits and mood, plus one line that logs anything.

**You.** A short walk-through sets your height, weight, goal and calories. Change any of it later.

## Your data

It saves on your device first and works with no signal. That is all, unless you make an account.

**With an account** (a phone number and a 4-digit PIN, free) a copy goes online, so any phone or computer opens the same log. Changes made in two places are put together.

- Five wrong PINs wait 15 minutes. Ten in a row lock the PIN until you use your recovery code, or set a new PIN on a phone that is still logged in. The server counts, not the app.
- The number is stored as a keyed hash, the PIN and recovery code as slow keyed hashes, and the log encrypted. Whoever runs the server holds the key, so they could read it.
- Numbers are not checked with a text. Someone could sign up with a number that is not theirs, but never open an account that already exists.
- Erase everything in Settings deletes the account too.

Without one, use Settings to save a backup. On iPhone, Safari and the Home Screen app keep separate data, so log in to both or use just one.

Food photos go to Anthropic with your own API key, or you can use the Claude app and paste the answer back. Photo numbers are estimates.

## On a Mac

`scripts/install-mac.sh` puts a Lock app on the Desktop. It serves a local copy at `http://localhost:4317/lock-in/`, works offline and updates itself. Log in to see the same log as your phone.

## Reminders

With a private code from Settings, the app nags every few minutes until you log what is missing. The phone works out a week of reminders, locks each one so only it can read it (RFC 8291), and hands the times to `sender/index.mjs`, which passes them on. The sender holds a push address, times and locked messages, nothing else, for one phone at a time.

It runs as a Neon Function with a private `reminders` bucket and an every-minute trigger. The same function keeps accounts under `/account/`, in Postgres (`sender/schema.sql`), with a login that can only read and write rows. Its secrets are `APP_URL`, `PEPPER`, `DATA_KEY`, `DB_USER`, `DB_PASSWORD`, `SECRET`, `VAPID_PUBLIC` and `VAPID_JWK`. A code is `<sender address> <SECRET> <VAPID_PUBLIC>` in base64url.

## Work on it

```sh
npm install
npm run dev
npm run check
```

Needs Node 22. The iPhone app is in [ios](ios/README.md). `CLAUDE.md` has the design rules and how the code is laid out. Pushing to `main` tests and publishes to GitHub Pages.

## Credits

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Food values are from the USDA National Nutrient Database, release 28. This is not medical advice.
