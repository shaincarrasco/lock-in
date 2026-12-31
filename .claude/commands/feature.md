---
description: Build a feature from idea to tested, small commits
argument-hint: what you want
---

Build this: $ARGUMENTS

1. Say in one sentence what the person can do afterwards and how many taps it takes. If a common action takes more than two taps, find a shorter way first.
2. Read `CLAUDE.md` and the closest existing feature in `src/features`. Reuse `src/ui` before writing a new component.
3. Put rules and math in `src/lib` as plain functions, with a unit test. Keep screens thin.
4. If saved data changes shape, add the field in `src/lib/schema.ts` so old saves still load, and test an old save.
5. Add one browser test in `tests/e2e` for the main path.
6. Run `/look`, then `npm run check`.
7. Commit in small steps. Say what you did not verify.
