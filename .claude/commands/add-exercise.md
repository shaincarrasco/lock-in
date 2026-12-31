---
description: Add an exercise to the library and the plan
argument-hint: exercise name
---

Add "$ARGUMENTS" to `src/data/exercises.ts`.

- Give it a stable id, the muscles it mainly works and helps with (names from `MUSCLE_NAMES`), the equipment it needs, a start weight that suits a beginner, a step that matches the real plates or pins, and one short cue.
- Only list equipment that exists in `EQUIPMENT` in `src/data/gyms.ts`.
- Never rename or remove an id that has shipped. Saved workouts point at it.
- Run `npm test`. The plan tests check that every gym still fills every slot.
