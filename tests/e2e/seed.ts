import type { Page } from '@playwright/test'

/** A made-up person with a few weeks of data. The clock is fixed to a Wednesday at 1:05 PM in Chicago. */
export const NOW = new Date('2026-05-13T13:05:00-05:00')

export async function open(
  page: Page,
  {
    seeded = true,
    route = 'today',
    theme = 'dark',
    mode = 'full',
    fresh = false,
  }: { seeded?: boolean; route?: string; theme?: 'light' | 'dark'; mode?: 'simple' | 'full'; fresh?: boolean } = {},
) {
  await page.clock.install({ time: NOW })
  if (seeded) {
    await page.addInitScript(
      (state) => {
        if (!localStorage.getItem('lock-in')) localStorage.setItem('lock-in', JSON.stringify(state))
      },
      seed(theme, mode),
    )
  } else {
    await page.emulateMedia({ colorScheme: theme })
    // Someone who already skipped the walk-through. `fresh` is someone who has never opened the app.
    if (!fresh)
      await page.addInitScript(() => {
        if (!localStorage.getItem('lock-in')) localStorage.setItem('lock-in', '{"version":1,"welcomed":true}')
      })
  }
  await page.goto(`#/${route}`)
  await page.getByRole('main').waitFor()
}

const day = (n: number) => {
  const d = new Date(Date.UTC(2026, 4, 13 + n))
  return d.toISOString().slice(0, 10)
}
const at = (n: number, h: number) => NOW.getTime() + n * 86_400_000 + (h - 13) * 3_600_000

export function seed(theme: string, mode: string) {
  const entry = (exercise: string, slot: string, weight: number, reps: number[], n: number) => ({
    exercise,
    slot,
    sets: reps.length,
    lo: 8,
    hi: 12,
    rest: 120,
    weight,
    target: 10,
    done: reps.map((r, i) => ({ weight, reps: r, at: at(n, 17) + i * 180_000 })),
  })
  const session = (n: number, focus: string, variant: string, entries: unknown[]) => ({
    id: `s${n}`,
    date: day(n),
    gym: 'depaul-loop',
    focus,
    variant,
    startedAt: at(n, 17),
    endedAt: at(n, 18),
    entries,
  })
  const push = (n: number, w: number) =>
    session(n, 'push', 'A', [
      entry('db-bench', 'chest', w, [10, 10, 9], n),
      entry('machine-shoulder-press', 'shoulders', 80, [12, 10, 10], n),
    ])
  const pull = (n: number) => session(n, 'pull', 'A', [entry('lat-pulldown', 'lats', 120, [12, 11, 10], n)])
  const legs = (n: number) => session(n, 'legs', 'A', [entry('leg-press', 'quads', 270, [12, 12, 11], n)])
  // kcal, protein, carbs, fat, fiber, then the vitamins and minerals.
  const full = (kcal: number, p: number, c: number, f: number, r: number) =>
    Array.from({ length: 30 }, (_, i) => [kcal, p, c, f, 6][i] ?? r * (i % 5 === 0 ? 90 : i % 3 === 0 ? 3 : 0.4))
  const food = (id: string, n: number, name: string, portion: string, amounts: number[], source = 'usda', ref?: string) => ({
    id,
    date: day(n),
    at: at(n, 9),
    name,
    portion,
    amounts,
    source,
    ...(ref && { ref }),
  })
  return {
    version: 1,
    welcomed: true,
    profile: { name: 'Sam', born: 2004, height: 70, activity: 'active', goal: 'keep' },
    gym: 'depaul-loop',
    body: 'male',
    theme,
    mode,
    goals: { kcal: 2400, protein: 160, carbs: 260, fat: 75, water: 100, sleep: 8 },
    checks: {},
    week: ['push', 'pull', 'legs', 'push', 'pull', 'legs', null],
    sessions: [
      push(-16, 45),
      pull(-15),
      legs(-14),
      push(-13, 50),
      pull(-12),
      legs(-10),
      push(-9, 50),
      pull(-8),
      legs(-7),
      push(-6, 55),
      pull(-5),
      push(-2, 55),
      pull(-1),
    ],
    active: null,
    restUntil: null,
    foods: [
      food('f1', -1, 'Greek yogurt, plain, nonfat', '1 container', full(100, 17, 6, 1, 0.8)),
      food('f2', -1, 'Turkey sandwich', '1 sandwich', full(420, 32, 44, 12, 1)),
      food('f3', 0, 'Oatmeal, cooked', '1 cup', full(166, 6, 28, 4, 0.6)),
      food('f4', 0, 'Eggs, scrambled', '2 large', full(203, 14, 2, 15, 1.2)),
      food('f5', 0, 'Chicken burrito bowl', 'about 520 g', full(745, 52, 78, 24, 2), 'photo'),
      food('f6', 0, 'Multivitamin', '1 tablet', full(0, 0, 0, 0, 3), 'supplement', 'v1'),
    ],
    saved: [
      { id: 'v1', name: 'Multivitamin', portion: '1 tablet', amounts: full(0, 0, 0, 0, 3), supplement: true },
      { id: 'v2', name: 'Creatine', portion: '5 g', amounts: Array(30).fill(null), supplement: true },
    ],
    days: {
      ...Object.fromEntries(
        Array.from({ length: 40 }, (_, i) => [
          day(-i - 1),
          { sleep: 7 + (i % 3) / 2, water: 60 + (i % 4) * 10, ...(i % 4 && { habits: ['read'] }) },
        ]),
      ),
      [day(0)]: {
        sleep: 7.5,
        water: 48,
        mood: 4,
        habits: ['read'],
        notes: [{ id: 'n1', at: at(0, 11), text: 'Called home', minutes: 20 }],
      },
    },
    habits: [
      { id: 'read', name: 'Read' },
      { id: 'stretch', name: 'Stretch' },
      { id: 'outside', name: 'Get outside' },
    ],
    courses: [
      { id: 'c1', name: 'Data Structures', goal: 8 },
      { id: 'c2', name: 'World History', goal: 4 },
    ],
    studied: [
      { id: 'l1', course: 'c1', date: day(-2), minutes: 95 },
      { id: 'l2', course: 'c1', date: day(-1), minutes: 120 },
      { id: 'l3', course: 'c2', date: day(0), minutes: 45 },
    ],
    timer: null,
    tasks: [
      { id: 't1', title: 'Problem set 4', course: 'c1', due: day(1), done: false },
      { id: 't2', title: 'Read chapters 6 and 7', course: 'c2', due: day(5), done: false },
      { id: 't3', title: 'Email the lab about hours', course: null, due: null, done: true },
    ],
    events: [-7, 0, 7].flatMap((w) => [
      {
        id: `e1${w}`,
        series: 'a',
        type: 'class',
        title: 'Data Structures',
        date: day(w),
        start: '10:10',
        end: '11:40',
        location: 'Room 214',
      },
      { id: `e2${w}`, series: 'b', type: 'class', title: 'World History', date: day(w), start: '14:00', end: '15:30', location: 'Hall 3' },
      {
        id: `e3${w}`,
        series: 'c',
        type: 'workout',
        title: 'Legs',
        date: day(w),
        start: '17:00',
        end: '18:15',
        location: '',
        focus: 'legs',
        gym: 'depaul-loop',
      },
      {
        id: `e4${w}`,
        series: 'd',
        type: 'workout',
        title: 'Push',
        date: day(w + 1),
        start: '17:00',
        end: '18:15',
        location: '',
        focus: 'push',
        gym: 'ymca-evanston',
      },
    ]),
    backedUpAt: null,
  }
}
