# Lock In

Workouts, food, study, calendar and your day, on your phone. Most things take one tap.

**Two ways to use it.** Simple shows one thing at a time and nothing else. Everything puts the whole day on one scroll. Switch at the bottom of Today.

**Gym.** Pick where you are and the workout changes to what that gym has, for the same muscles. The weight is already set. Type how many reps you did and it saves. A body shows what you are working.

**Food.** Take a photo or search 8,000 foods. See calories, macros and 24 other nutrients. Supplements count too.

**Study.** One tap starts a timer for a class. To-dos show up when they are due.

**Calendar.** Classes, workouts and everything else. Move one, or that one and all later ones.

**At home.** Cannot make the gym? The same muscles with bars, one dumbbell, or nothing.

**Sore?** Tap where it hurts for a few easy moves. If today would train it, the app offers a day that does not.

**Today.** Swipe the week for any earlier day. What is next, water, sleep, weight, habits and mood, plus one line that logs anything.

## Your data

It stays on your device. There is no account. Use Settings to save a backup or move to another phone. On iPhone, Safari and the Home Screen app keep separate data, so add it to your Home Screen first and use it from there.

Food photos go to Anthropic with your own API key, or you can use the Claude app and paste the answer back. Photo numbers are estimates.

## On a Mac

`scripts/install-mac.sh` puts a Lock In app on the Desktop. It serves a local copy at `http://localhost:4317/lock-in/`, works offline and updates itself. Its data is separate from the phone's. Move it over with a backup.

## Reminders

With a private code from Settings, the app nags every few minutes until you log what is missing. The phone works out a week of reminders, locks each one so only it can read it (RFC 8291), and hands the times to `sender/index.mjs`, which passes them on. The sender holds a push address, times and locked messages, nothing else, for one phone at a time.

It runs as a Neon Function with a private `reminders` bucket and an every-minute trigger. Its secrets are `APP_URL`, `SECRET`, `VAPID_PUBLIC` and `VAPID_JWK`. A code is `<sender address> <SECRET> <VAPID_PUBLIC>` in base64url.

## Work on it

```sh
npm install
npm run dev
npm run check
```

Needs Node 22. `CLAUDE.md` has the design rules and how the code is laid out. Pushing to `main` tests and publishes to GitHub Pages.

## Credits

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Food values are from the USDA National Nutrient Database, release 28. This is not medical advice.
