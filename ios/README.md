# Lock for iPhone

The same page as the website, inside a small Swift app that can do what a website cannot:

- **Blocks apps** with Apple's Screen Time. No account, no Shortcuts, no signal. It shuts an app while it is open.
- **Sends its own reminders.** No code and no sender.
- **Keeps a second copy** of the log outside the page's storage.

| Folder    | What it is                                                                |
| --------- | ------------------------------------------------------------------------- |
| `App`     | The window, the page, and `Desk.swift`, which answers what the page asks  |
| `Shared`  | `Gate.swift`: when apps wait, used by the app and all three extensions    |
| `Monitor` | Woken by iOS at 4 AM, at midnight, and when push-up minutes run out       |
| `Shield`  | The screen someone sees on a locked app                                   |
| `Action`  | What its two buttons do                                                   |
| `Tests`   | The rules, and that the page gets everything it needs from inside the app |

`src/lib/gate.ts` decides the times, so the website and the app can never disagree. It reaches a week ahead: a phone that stops opening Lock is not blocked for good.

## Run it

Needs a Mac with Xcode 26.5 or newer and `brew install xcodegen`.

```sh
LOCK_TEAM=XXXXXXXXXX npm run ios
open ios/Lock.xcodeproj
```

`XXXXXXXXXX` is the Team ID from developer.apple.com, under Membership. Pick your iPhone at the top of Xcode and press Run. Blocking needs a paid membership even on your own phone, and does nothing in the simulator.

After changing the page, run `npm run ios` again.

## Names Apple needs

Apple approves blocking for each of these on its own.

- `io.github.shaincarrasco.lock`
- `io.github.shaincarrasco.lock.monitor`
- `io.github.shaincarrasco.lock.shield`
- `io.github.shaincarrasco.lock.action`

Shared group: `group.io.github.shaincarrasco.lock`. To use other names, change `LOCK_ID` in `project.yml`. After the first upload they can never change.

## Send it to TestFlight

`.github/workflows/testflight.yml` builds and uploads from GitHub, so no Mac is needed. It only runs by hand, after Apple approved all four names, with these secrets set in the repository: `APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID` and `ASC_KEY` (the whole `.p8` file, from App Store Connect, Users and Access, Integrations). Nobody has run it yet.

## Check on a real iPhone

The simulator cannot block anything, so before anyone else gets it:

1. Turn on Workout first, pick two apps, open one. The Lock screen shows.
2. Open Lock from there. It lands on Workout first.
3. Do two push-ups by touch, open the app, keep scrolling. It shuts after two minutes.
4. Lock the phone overnight. The apps are shut after 4 AM on a workout day, and open on a rest day.
5. Save a workout. They open.
6. Turn on reminders, close Lock, wait for one.
7. Count push-ups with the camera, check a lift from a video, save a backup file, log in.
