# Lock

A phone app for one person's workouts, food, study, calendar and day. It is a static page: React, TypeScript, Tailwind. Everything is saved on the device first and works with no signal. An account is optional and keeps a copy online. `sender/` is the server: it passes on reminders it cannot read, and keeps accounts.

The test for every change: could someone do it one-handed, out of breath, in a basement with no signal?

## Commands

| Run             | What it does                                                                          |
| --------------- | ------------------------------------------------------------------------------------- |
| `npm run dev`   | Work on it                                                                            |
| `npm run check` | Everything CI runs. Has to pass before a commit                                       |
| `npm run shots` | Screenshots of every section, light and dark (needs `npm run preview -- --port 4173`) |
| `npm run guard` | Looks for keys, private data and banned styles                                        |

Slash commands: `/feature`, `/look`, `/add-exercise`, `/add-gym`, `/ship`.

## Where things go

- `src/lib` rules and math. Plain functions, no React, unit tested.
- `src/data` gyms, exercises, plan, nutrients. Facts carry a source.
- `src/ui` shared parts. `src/features/<section>` screens.
- `src/lib/nags.ts` decides what is missing right now. Anything new that can be logged gets a rule there and a `log-<id>` spot on Today.
- Two modes, `state.mode`. Simple (the default) shows one thing at a time, with every other open thing one tap away in any order: `src/lib/now.ts` picks it, `today/NowCard.tsx` shows it. Full is one scroll that logs it all (`today/Full.tsx`). A new feature earns a place in Simple only if most people need it most days.
- Today opens on today. History is the week strip on top; every part of Today takes a `day`.
- `src/data/gyms.ts` has built-in gyms. People add their own in `state.gyms`; use `allGyms()` to list and `gymById()` to look up.
- `src/data/home-exercises.ts` is training without a gym. Gyms with `home: true` show up under "Do it at home".
- `src/data/recovery.ts` holds what helps each sore spot, with sources.
- `src/features/welcome` is a list of optional questions, never a forced order, and every phone, PIN and recovery code screen. `src/lib/targets.ts` works out calories, with sources.
- `src/lib/units.ts` turns saved pounds, ounces and inches into what is shown. Saved data never changes units.
- `src/lib/layout.ts` is what Today shows and its order. A new part of Today needs a line in `PARTS` and one in `today/Full.tsx`.
- `src/features/gym/live` is the workout screen: `One.tsx` (keypad or one button) and `Checklist.tsx`, picked by `state.train.how`.
- `src/data/push.ts` holds the lines that motivate, `src/lib/push.ts` picks one. Facts come from the person's own log. No borrowed quotes, nothing about how a body looks, nothing that praises eating less.
- `src/lib/gate.ts` says when Instagram and TikTok wait. The server only gets times, and the private link only ever answers `wait` or `open`. When anything is unclear it is open. Push-ups earn minutes: `earn()` moves the start of the wait, so it locks again with no new message to the server.
- `src/lib/form` checks a lift from a video, on the phone: `pose.ts` finds the joints, `measure.ts` the reps, `lifts.ts` holds each lift's checks with sources, `judge.ts` puts it together. The model sits in `public/pose` and is only downloaded on first use. Say what it cannot see; half turned is never "wrong". `count.ts` counts push-ups live from the camera, whose pictures are never kept.
- `ios/` is the iPhone app around this page; read `ios/README.md`. `src/lib/native.ts` is all the two say to each other, and `inApp` is true there. Words about blocking use `THEM`. The website must work the same without it.
- `unused()` in `src/lib/layout.ts` offers to hide parts nobody touched for two weeks. A new part that logs something needs a line in `lastUse`.
- Settings is a list of pages in `src/features/settings/parts`. A choice someone may want to make goes there.
- `src/lib/account.ts` talks to the server, `src/lib/merge.ts` puts two devices together. A new list in the saved data needs a line in `LISTS` there.
- `sender/accounts.mjs` is all the account rules. `sender/schema.sql` is the database. Try a change to it on a Neon branch first.
- `src/lib/update.ts` and `public/worker.js` replace an old version by themselves, never while someone types or trains. Do not go back to asking.
- `src/ui/DayRing.tsx` is the day as a dial, `src/ui/LockMark.tsx` the logo. `public/lock.svg` is the same mark; make the PNGs from it.
- `src/lib/store.ts` is the only way to read or change saved data.

## Never

- Put a name, schedule, key, setup code or real log in this repository. The page is public. Tests use made-up people.
- Send a lift video anywhere. It is read on the phone and forgotten.
- Send data anywhere except the food photo to Anthropic, with the person's own key, sealed reminders to the sender, and the log to the person's own account if they made one. Keys, pepper and reminder code never go in this repository.
- Open or reset an account with a phone number alone. A try is counted before the PIN is checked, always on the server.
- Change the shape of saved data without keeping old saves readable. Never rename an exercise or gym id.
- Present a guess as a fact. Unsure equipment says so, photo nutrition says it is an estimate, and missing vitamin data says "no data", not 0.
- Render text from outside as HTML.

## Look

Dark first: design and judge every screen on slate, then check chalk. The app opens dark, whatever the phone is set to. Slate surfaces, rope blue for action, yellow tape for "you are here", wide Archivo for titles and big numbers. It should feel like an instrument from a few years ahead: near-black slate, fine tick marks, one dial you read at a glance, big type, and lots of room. Futuristic comes from precision, never from effects. The words to hold it to: calm, legible, tactile, restrained, native, fast.

- **Color.** Only tokens from `src/index.css`. People can pick another color for rope, so never write the blue by hand. `rope` fills, `rope-ink` is for text, icons and muscles. Rope means you can act on it or it is done. Tape marks the current thing and nothing else. Never neon.
- **Hierarchy.** One thing per screen is clearly the biggest. One filled button per area.
- **Type.** Use the named sizes. Sentence case. The wide cut is for page titles and key numbers only. Numbers are tabular.
- **Space.** 4 px grid, 20 px page margin, 12 px between cards, 32 px between sections.
- **Shape.** Controls 12, cards 18, sheets 26. No card inside a card. Lists use hairlines, not boxes.
- **Touch.** Targets at least 44 px, with a pressed state. Main actions sit in the lower half. Inputs at least 16 px, so iOS does not zoom.
- **Motion.** 100 to 300 ms (the logo locking may take 800), only to show what changed or where something went. Respect reduced motion.
- **Words.** Say what happens, in words a friend would use. No jargon, no exclamation marks, no instructions a better layout would make unnecessary.
- **States.** Every screen has an empty state with a way forward. Every delete can be undone or asks twice.
- **Dark leads, light still works.** Depth on slate comes from lighter surfaces, not shadows. Text contrast at least 4.5 to 1.

Not used here: all caps labels, monospace, gradients, glows, glass everywhere, emoji as icons, badges as decoration, rows of identical stat cards, icon buttons without a name.

## Quality triggers

These run on their own:

- After every edit: Prettier and Oxlint on that file.
- Before Claude says it is done: guard, types and unit tests.
- On every push: all of that plus browser tests, accessibility in both themes, offline and an audit of dependencies. Only a green `main` is published.

Do these yourself when the change calls for it:

- Touched a screen: run `/look`.
- Touched `schema.ts` or `transfer.ts`: test an old save and a backup round trip.
- Touched `accounts.mjs`: run `tests/unit/accounts.test.ts`, then try to break in.
- Touched `foodphoto.ts`: read the current Claude API docs first.
- A function passes 60 lines or a file passes 400: split it.
- An effect returns the value of a browser call: use braces. Newer Chrome returns promises from scroll calls, and React crashes on them.
