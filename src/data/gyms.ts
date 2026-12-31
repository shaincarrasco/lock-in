export const EQUIPMENT = {
  rack: 'Squat rack',
  barbell: 'Barbell and plates',
  bench: 'Adjustable bench',
  platform: 'Deadlift platform',
  dumbbells: 'Dumbbells',
  dumbbell: 'One dumbbell',
  kettlebells: 'Kettlebells',
  cables: 'Cable station',
  pullupBar: 'Pull-up bar',
  dipBars: 'Dip bars',
  trx: 'TRX straps',
  chestPress: 'Chest press machine',
  shoulderPress: 'Shoulder press machine',
  pecDeck: 'Pec deck',
  pulldown: 'Lat pulldown',
  seatedRow: 'Seated row',
  hackSquat: 'Hack squat',
  legPress: 'Leg press',
  legExt: 'Leg extension',
  legCurl: 'Leg curl',
  calfRaise: 'Calf raise machine',
} as const
export type Equipment = keyof typeof EQUIPMENT
export const ALL_EQUIPMENT = Object.keys(EQUIPMENT) as Equipment[]

/** 'yes' was named by a source; 'likely' and 'unlikely' are our reading and need a look in person. */
export type Status = 'yes' | 'likely' | 'unlikely'

export type Gym = {
  id: string
  name: string
  short: string
  address: string
  hours: string
  /** What the sources say, in one or two sentences. */
  found: string
  source: { label: string; url: string } | null
  equipment: Record<Equipment, Status>
  /** Somewhere to train on a day the gym is out of reach. */
  home?: boolean
  /** The heaviest weight there is, in lb. */
  heaviest?: number
}

const has = (yes: Equipment[], likely: Equipment[]): Record<Equipment, Status> =>
  Object.fromEntries(ALL_EQUIPMENT.map((e) => [e, yes.includes(e) ? 'yes' : likely.includes(e) ? 'likely' : 'unlikely'])) as Record<
    Equipment,
    Status
  >

const plain = (g: Pick<Gym, 'id' | 'name' | 'address' | 'found' | 'equipment'>): Gym => ({
  ...g,
  short: g.name,
  hours: 'Any time',
  source: null,
})
const EVERYTHING = ALL_EQUIPMENT.filter((e) => e !== 'dumbbell')

export const GYMS: Gym[] = [
  plain({
    id: 'full-gym',
    name: 'A regular gym',
    address: 'Racks, cables, machines and dumbbells',
    found: 'What most gyms have. Turn off anything yours does not.',
    equipment: has(EVERYTHING, []),
  }),
  {
    id: 'depaul-loop',
    name: 'DePaul Loop Fitness Center',
    short: 'DePaul Loop',
    address: 'CDM Center basement, 243 S Wabash Ave',
    hours: 'Open during CDM building hours, closed on DePaul holidays',
    found:
      'DePaul lists pin-loaded strength machines, dumbbells, kettlebells, TRX and a SYNRGY station. A 2016 article said it had no bench press or chest press, so this plan avoids both.',
    source: {
      label: 'DePaul Campus Recreation',
      url: 'https://resources.depaul.edu/campus-recreation/facility/Pages/loop-fitness-center.aspx',
    },
    equipment: has(
      ['dumbbells', 'kettlebells', 'trx'],
      ['cables', 'pullupBar', 'pulldown', 'seatedRow', 'shoulderPress', 'legPress', 'legExt', 'legCurl'],
    ),
  },
  {
    id: 'depaul-lincoln-park',
    name: 'Ray Meyer Fitness Center',
    short: 'DePaul Lincoln Park',
    address: '2235 N Sheffield Ave',
    hours: 'Check DePaul Campus Recreation for hours',
    found:
      'DePaul names squat racks, two deadlift platforms, dumbbells and a multi-person functional trainer. Life Fitness says it also has pin-loaded machines, without listing them.',
    source: {
      label: 'DePaul Newsline',
      url: 'https://resources.depaul.edu/newsline/sections/campus-and-community/Pages/The-Ray-turns-20.aspx',
    },
    equipment: has(
      ['rack', 'barbell', 'platform', 'dumbbells'],
      [
        'bench',
        'cables',
        'kettlebells',
        'pullupBar',
        'chestPress',
        'shoulderPress',
        'pecDeck',
        'pulldown',
        'seatedRow',
        'legPress',
        'legExt',
        'legCurl',
        'calfRaise',
      ],
    ),
  },
  {
    id: 'blink-evanston',
    name: 'Blink Fitness Evanston',
    short: 'Blink Evanston',
    address: '1926 Dempster St',
    hours: 'Staffed Mon to Fri 7 AM to 10 PM, weekends 9 AM to 5 PM. 24/7 entry on some plans',
    found:
      'Blink lists six squat racks, a deadlift platform, a hack squat, benches, dumbbells to 100 lb, cable machines, pin machines and turf. It does not name each pin machine.',
    source: { label: 'Blink Evanston', url: 'https://www.blinkevanston.com/about' },
    equipment: has(
      ['rack', 'barbell', 'platform', 'hackSquat', 'bench', 'dumbbells', 'cables', 'kettlebells'],
      ['pullupBar', 'chestPress', 'shoulderPress', 'pecDeck', 'pulldown', 'seatedRow', 'legPress', 'legExt', 'legCurl', 'calfRaise'],
    ),
  },
  {
    id: 'ymca-evanston',
    name: 'McGaw YMCA',
    short: 'YMCA Evanston',
    address: '1000 Grove St',
    hours: 'Mon to Fri 5 AM to 8 PM, Sat 8 AM to 6 PM, Sun 8 AM to 5 PM',
    found: 'The Y only says "strength equipment" and "free weights", so every item here is a guess until you check it.',
    source: { label: 'McGaw YMCA', url: 'https://www.mcgawymca.org/locations/main-branch/amenitites/' },
    equipment: has(
      [],
      [
        'dumbbells',
        'bench',
        'rack',
        'barbell',
        'cables',
        'pullupBar',
        'chestPress',
        'shoulderPress',
        'pecDeck',
        'pulldown',
        'seatedRow',
        'legPress',
        'legExt',
        'legCurl',
      ],
    ),
  },
  {
    id: 'home-bars',
    name: 'Home with bars',
    short: 'Home with bars',
    address: 'Pull-up bar and dip bars',
    hours: 'Any time',
    found: 'Pull-ups, dips and rows on the bars, and the floor for the rest. A loaded backpack stands in for small weights.',
    source: null,
    equipment: has(['pullupBar', 'dipBars'], []),
    home: true,
  },
  {
    id: 'home-dumbbell',
    name: 'Home with one dumbbell',
    short: 'Home with a dumbbell',
    address: 'One dumbbell, up to 50 lb',
    hours: 'Any time',
    found: 'One side at a time with a single dumbbell. It never asks for more than 50 lb.',
    source: null,
    equipment: has(['dumbbell'], []),
    home: true,
    heaviest: 50,
  },
  {
    id: 'home-floor',
    name: 'No equipment',
    short: 'No equipment',
    address: 'Just the floor, a chair and a backpack',
    hours: 'Any time',
    found: 'Bodyweight moves, plus a backpack you fill with books or water bottles.',
    source: null,
    equipment: has([], []),
    home: true,
  },
  {
    id: 'dumbbells-only',
    name: 'Dumbbells only',
    short: 'Dumbbells only',
    address: 'A hotel gym, or a full set at home',
    hours: 'Any time',
    found: 'A plan that needs only dumbbells and the floor.',
    source: null,
    equipment: has(['dumbbells'], []),
  },
]

export const HOMES = GYMS.filter((g) => g.home)

/** Gyms people added themselves. The store fills this in whenever they change. */
export type OwnGym = { id: string; name: string; from: 'full' | 'dumbbells' | 'nothing'; gone?: boolean | undefined }
let own: Gym[] = []
let gone = new Set<string>()
export function setOwnGyms(list: OwnGym[]): void {
  own = list.map((g) =>
    plain({
      id: g.id,
      name: g.name,
      address: 'Your gym',
      found: 'Turn on what it has. Your workouts change to match.',
      equipment: has(g.from === 'full' ? EVERYTHING : g.from === 'dumbbells' ? ['dumbbells', 'bench'] : [], []),
    }),
  )
  gone = new Set(list.filter((g) => g.gone).map((g) => g.id))
}
/** The ones to pick from: their own first. A removed gym only lives on in old workouts. */
export const allGyms = (): Gym[] => [...own.filter((g) => !gone.has(g.id)), ...GYMS]
export const isOwn = (id: string): boolean => own.some((g) => g.id === id)

export const gymById = (id: string): Gym => own.find((g) => g.id === id) ?? GYMS.find((g) => g.id === id) ?? GYMS[0]!

export type EquipmentChecks = Record<string, Partial<Record<Equipment, boolean>>>

/** What a gym has, after the person's own checks. */
export function equipmentAt(gymId: string, checks: EquipmentChecks): Set<Equipment> {
  const gym = gymById(gymId)
  const have = new Set(ALL_EQUIPMENT.filter((e) => checks[gym.id]?.[e] ?? gym.equipment[e] !== 'unlikely'))
  if (have.has('dumbbells')) have.add('dumbbell')
  return have
}
