---
description: Screenshot every section in light and dark, judge it, and fix what is off
argument-hint: optional section to focus on
---

Focus: $ARGUMENTS (all sections if empty)

1. `npm run build`, start `npm run preview -- --port 4173` in the background, then `npm run shots`.
2. Open every image in `shots/`. Do not judge from code.
3. Score each screen from 1 to 5 on hierarchy, restraint, spacing, type, color, touch targets and empty states, against "Look" in `CLAUDE.md`.
4. Fix everything under 4. Take one thing away from each screen if you can.
5. Repeat until nothing is under 4, then stop the preview server.
