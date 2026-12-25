import { ceilingLamps } from './mall/lamps.js'
import { holesAbove, ringOf } from './mall/storeys.js'

/**
 * Shopping centre Kvartal. The rooms, the doors, the openings, the escalators and the levels are from the plans of the
 * architects, https://www.kta.ee/kvartal, and the shops from the map of the house, https://kvartal.com.ee/majajuht/. The
 * materials are from the photos of Kaido Haagen and Tõnu Tunnel on the page of the architects. All were seen on 2026-12-25.
 * GUESSES.md has what they do not show.
 *
 * The house calls its floors 0, 1 and 2. Floor 0 lies a metre below Turu street, and floor 1 is level with Aleksandri street.
 * Above floor 2 is a car park, and the escalator to V Spa on floor 4 goes past it. More of the car park is below floor 0.
 */
const [HEIGHT, FIRST, SECOND, SPA, TOP] = [4.2, 4.8, 9.6, 17.51, 23.4]
/** The moving walkway goes this far down to the car park. */
const DOWN = -3.3
/** The doors to Turu street near Riia street and near Soola street, and the door to Riia street, above floor 0. */
const [NORTH, SOUTH, RIIA] = [1.1, 1.1, 1.5]

const [RED, GREEN, INK] = ['#d8241c', '#4f9a3c', '#26282a']
const HM = { name: 'H&M', kind: 'clothes', sign: RED, height: 0.4, lean: 0.2 }

/** Each side starts at `from` and ends where the next one starts. They go round clockwise, as seen from above. */
const GROUND_SIDES = [
  { from: [35.9, 21.41], name: 'POKE BOWL', kind: 'sushi', sign: INK },
  { from: [35.9, 15.21] },
  { from: [35.9, 10.33], name: 'R-KIOSK', kind: 'grocery', sign: '#1d4f9c' },
  { from: [35.9, 3.76] },
  { from: [35.9, 2.44], isStreet: true },
  { from: [32.43, 2.44] },
  { from: [32.43, 9.39], name: 'CHI', kind: 'wok', sign: INK },
  { from: [32.43, 15.96], name: 'CANDY POP', kind: 'sweets', sign: '#d43a7c' },
  { from: [32.43, 21.41], name: 'CANDY POP', kind: 'sweets', sign: '#d43a7c' },
  { from: [23.81, 21.41] },
  { from: [22.21, 21.41], name: 'CHI', kind: 'wok', sign: INK },
  { from: [15.46, 15.02], name: 'HESBURGER', kind: 'fast', sign: RED },
  { from: [10.5, 10.14], name: 'HESBURGER', kind: 'fast', sign: RED },
  { from: [0.37, 10.14], isStreet: true },
  { from: [0.37, 16.43] },
  { from: [7.69, 16.43] },
  { from: [7.78, 18.78], kind: 'clothes' },
  { from: [16.47, 27.41], kind: 'clothes' },
  { from: [18.28, 29.2], ...HM },
  { from: [40.49, 29.2], name: 'TIARE LILLEPOOD', kind: 'flowers', sign: GREEN },
  { from: [44.52, 29.2], name: 'TIARE LILLEPOOD', kind: 'flowers', sign: GREEN },
  { from: [49.2, 33.99], name: 'JUUSTUKUNINGAD', kind: 'grocery', sign: '#b8862b' },
  { from: [49.2, 38.4], name: 'INSTRUMENTARIUM', kind: 'optics', sign: RED },
  // Sokisahtel, and the passage to the car park behind it.
  { from: [49.2, 41.88] }, { from: [49.2, 47.2] }, { from: [45.4, 47.2] }, { from: [45.4, 51.1] }, { from: [49.2, 51.1] },
  { from: [49.2, 51.4] }, { from: [30.2, 51.4] }, { from: [30.2, 54.45] }, { from: [49.2, 54.45] },
  { from: [49.2, 54.65] },
  { from: [34.4, 54.65] },
  { from: [34.4, 58.03] },
  { from: [27.18, 61.78], name: 'PERE OPTIKA', kind: 'optics', sign: '#1f5f9c' },
  { from: [21.09, 64.81], name: 'APOTHEKA', kind: 'pharmacy', sign: GREEN },
  { from: [8.25, 71.17] },
  { from: [0.37, 71.83], isStreet: true },
  { from: [0.37, 80.09] },
  { from: [6.94, 80.09] },
  { from: [11.44, 77.63] },
  { from: [13.12, 76.71], name: 'KODU & KONTOR', kind: 'gifts', sign: INK },
  { from: [30.08, 67.98], name: 'VALGEKIHV', kind: 'gifts', sign: INK },
  { from: [40.21, 62.91], name: 'PET CITY', kind: 'goods', sign: GREEN },
  { from: [48.73, 62.91], name: 'PHOTOPOINT', kind: 'phones', sign: RED },
  { from: [57.17, 62.91] },
  { from: [66.07, 62.91], name: 'TAARARING', kind: 'empty', sign: GREEN },
  { from: [74.04, 62.91] },
  { from: [74.04, 58.22] },
  { from: [60.17, 58.22] },
  { from: [57.17, 55.12] },
  { from: [57.17, 43.19] },
  { from: [56.04, 43.19], name: 'COOP MAKSIMARKET', kind: 'grocery', sign: '#1d4f9c', height: 0.4 },
  { from: [56.04, 15.77] },
  { from: [52.3, 15.77] },
  { from: [49.58, 21.41], name: 'VASULA LIHAPOOD', kind: 'grocery', sign: RED },
  { from: [44.8, 21.41], name: 'CAFFEINE', kind: 'cafe', sign: INK },
  { from: [41.05, 21.41], name: 'POKE BOWL', kind: 'sushi', sign: INK },
]
const FIRST_SIDES = [
  { from: [99.44, 6.2], isStreet: true },
  { from: [91.38, 6.2] },
  { from: [91.38, 12.68], name: 'LABOCCA', kind: 'restaurant', sign: INK },
  { from: [82.47, 21.31], name: 'LABOCCA', kind: 'restaurant', sign: INK },
  { from: [73.76, 25.45], name: 'APOLLO', kind: 'books', sign: RED },
  { from: [61.2, 31.46], name: 'WEEKEND', kind: 'clothes', sign: INK, height: 0.36 },
  { from: [34.86, 31.74], name: 'WEEKEND', kind: 'clothes', sign: INK, height: 0.36 },
  { from: [23.52, 20.28], name: 'SALON+', kind: 'hair', sign: INK },
  { from: [15, 11.55] },
  { from: [11.06, 11.55], name: 'MYSUSHI', kind: 'sushi', sign: RED },
  { from: [11.06, 16.43] },
  { from: [7.78, 16.43] },
  { from: [7.78, 18.78], ...HM },
  { from: [26.71, 37.75], ...HM },
  { from: [49.2, 37.84], kind: 'clothes' },
  { from: [49.2, 54.65], kind: 'clothes' },
  { from: [46.58, 57.28], ...HM },
  { from: [35.61, 57.28], kind: 'clothes' },
  { from: [9.37, 69.95] },
  { from: [7.87, 70.61], name: 'AVANCIA ILUSALONG', kind: 'beauty', sign: INK },
  { from: [7.87, 76.71] },
  { from: [12.56, 76.71], name: 'TÜ KLIINIKUM', kind: 'pharmacy', sign: '#1d4f9c' },
  { from: [21.93, 72.3], name: 'SPORTLAND', kind: 'clothes', sign: RED, height: 0.36 },
  { from: [37.77, 63.38], name: 'SPORTLAND', kind: 'clothes', sign: RED, height: 0.36 },
  { from: [56.42, 62.91] },
  { from: [65.6, 62.91], name: 'DOUGLAS', kind: 'beauty', sign: '#1f6f6a', height: 0.36 },
  { from: [65.6, 46.01] },
  { from: [65.6, 37.75], name: 'DANIJA', kind: 'clothes', sign: RED },
  { from: [74.13, 33.99], name: 'VAPISTA', kind: 'goods', sign: INK },
  { from: [82.47, 29.95], name: 'MILEEDI LILLEPOOD', kind: 'flowers', sign: GREEN },
  { from: [88.1, 27.23], name: 'VAPIANO', kind: 'restaurant', sign: RED, height: 0.36 },
  { from: [92.78, 24.98] },
  { from: [92.78, 19.15], name: 'BALBIINO', kind: 'sweets', sign: '#2f6fb5' },
  { from: [99.44, 19.15], isStreet: true },
]
const SECOND_SIDES = [
  { from: [65.6, 29.77], name: 'TRADEHOUSE', kind: 'beauty', sign: INK, height: 0.36 },
  { from: [39.36, 29.77], name: 'KIRG', kind: 'clothes', sign: RED },
  { from: [31.87, 29.77] },
  { from: [26.05, 29.77], name: 'SINSAY', kind: 'clothes', sign: INK, height: 0.36 },
  { from: [26.05, 46.76], name: 'KRABA', kind: 'goods', sign: GREEN, height: 0.36 },
  { from: [26.05, 62.91], name: 'JUKU', kind: 'toys', sign: '#e07a1f', height: 0.36 },
  { from: [41.05, 62.91], name: 'MINISO', kind: 'toys', sign: RED },
  { from: [48.92, 62.91] },
  { from: [57.17, 62.91] },
  { from: [65.6, 62.91], name: 'V CAFÉ', kind: 'cafe', sign: INK },
  { from: [65.6, 54.93], name: 'OHOO OUTLET', kind: 'clothes', sign: INK, height: 0.36 },
]
/** The shop in the middle of the upper floor. Its sides go the other way round, because the hall is outside them. */
const PEPCO = [[49.2, 37.84], [49.2, 57.75], [32.05, 57.75], [32.05, 37.84]].map((from) => ({ from, name: 'PEPCO', kind: 'clothes', sign: '#1d4f9c', height: 0.4 }))

/** The desk of the spa stands beside the end of the escalator, and the doors to its changing rooms are on the left. The lifts of the house stop here too. */
const SPA_SIDES = [
  [52.75, 44.2], [49.4, 44.2], [49.4, 57.4], [41.05, 57.4, 'plum'], [41.05, 62.91], [65.6, 62.91, 'plum'], [65.6, 57.4], [57.3, 57.4, 'plum'], [57.3, 54.9], [52.75, 54.9],
].map(([u, v, tone = 'cream']) => ({ from: [u, v], tone }))

/** The moving walkway: its upper end, its length, and the parts at both ends that are flat. */
const WALKWAY = { at: [48.7, 52.93], run: 16, flat: 1.2 }

/** A passage that goes up from the hall to a door, and the level part behind the door. */
const slope = (rise, from, to, ring, landing) => [ring, landing].map((r) => ({ ring: r, from, to, rise }))
const SLOPES = [
  ...slope(NORTH, [22.21, 21.41], [10.5, 10.14],
    [[10.5, 10.14], [4.47, 16.43], [7.69, 16.43], [7.78, 18.78], [16.47, 27.41], [22.21, 21.41]],
    [[10.5, 10.14], [0.37, 10.14], [0.37, 16.43], [4.47, 16.43]]),
  ...slope(SOUTH, [27.18, 61.78], [8.25, 71.17],
    [[27.18, 61.78], [8.25, 71.17], [11.44, 77.63], [13.12, 76.71], [30.08, 67.98]],
    [[8.25, 71.17], [0.37, 71.83], [0.37, 80.09], [6.94, 80.09], [11.44, 77.63]]),
  ...slope(RIIA, [35.9, 21.41], [35.9, 4.69],
    [[35.9, 21.41], [35.9, 4.69], [32.43, 4.69], [32.43, 21.41]],
    [[35.9, 4.69], [35.9, 2.44], [32.43, 2.44], [32.43, 4.69]]),
  ...slope(DOWN, [WALKWAY.at[0] - WALKWAY.flat, WALKWAY.at[1]], [WALKWAY.at[0] - WALKWAY.run + WALKWAY.flat, WALKWAY.at[1]],
    [[47.5, 51.4], [33.9, 51.4], [33.9, 54.45], [47.5, 54.45]],
    [[33.9, 51.4], [30.2, 51.4], [30.2, 54.45], [33.9, 54.45]]),
]
/** The first floor without its slopes. */
const FLAT = [
  [35.9, 21.41], [32.43, 21.41], [23.81, 21.41], [22.21, 21.41], [16.47, 27.41], [18.28, 29.2], [40.49, 29.2], [44.52, 29.2], [49.2, 33.99], [49.2, 47.2], [45.4, 47.2], [45.4, 51.1], [49.2, 51.1], [49.2, 51.4], [47.5, 51.4], [47.5, 54.45], [49.2, 54.45], [49.2, 54.65], [34.4, 54.65], [34.4, 58.03], [27.18, 61.78], [30.08, 67.98],
  [40.21, 62.91], [74.04, 62.91], [74.04, 58.22], [60.17, 58.22], [57.17, 55.12], [57.17, 43.19], [56.04, 43.19], [56.04, 15.77], [52.3, 15.77], [49.58, 21.41],
]

const HALL = {
  look: 'white',
  top: TOP,
  /** The glass roof is a tall white shaft above the opening of floor 2, beside the escalator to the spa. */
  skylight: { at: [52.9, 38.4, 59.3, 54.5], storey: 2, eaves: 7.6 },
  openings: [
    { storeys: [1], ring: [[53.42, 41.88], [49.48, 41.88], [49.48, 54.65], [53.42, 54.65]] },
    { storeys: [1], ring: [[13.78, 17], [8.06, 17], [8.06, 18.87], [17.60, 27.87], [21.22, 24.00]] },
    { storeys: [1], ring: [[19.80, 65.72], [7.97, 71.7], [9.65, 75.1], [21.48, 69.02]] },
    { storeys: [2], ring: [[59.42, 38.22], [52.95, 38.22], [52.95, 41.88], [49.48, 41.88], [49.48, 54.65], [59.42, 54.65]] },
    { storeys: [2], ring: [[48.83, 33.99], [32.43, 33.99], [32.43, 37.65], [48.83, 37.65]] },
    { storeys: [3], ring: [[52.6, 44.35], [49.55, 44.35], [49.55, 57.9], [52.6, 57.9]] },
  ],
  storeys: [
    { y: 0, sides: GROUND_SIDES, slopes: SLOPES, flat: FLAT },
    { y: FIRST, sides: FIRST_SIDES },
    { y: SECOND, sides: SECOND_SIDES, islands: [PEPCO] },
    { y: SPA, sides: SPA_SIDES },
  ],
  /** The hall at Aleksandri street is two floors high. */
  shafts: [{
    storey: 1, top: 13.4,
    sides: [
      { from: [99.34, 13.71], windows: 'panels' }, { from: [82.85, 21.88] }, { from: [82.85, 29.58], windows: 'panels' }, { from: [92.6, 24.79] }, { from: [92.6, 19.06] },
      { from: [99.34, 19.06], windows: 'street' },
    ],
  }],
  escalators: [
    { storey: 0, at: [51.08, 41.88], run: 12.76, isOpenBelow: true },
    { storey: 1, at: [51.08, 41.88], run: 12.76 },
    { storey: 2, at: [51.08, 41.88], run: 16, isOpenBelow: true },
    { storey: 0, at: WALKWAY.at, turn: -90, run: WALKWAY.run, rise: DOWN },
    { storey: 0, at: [10.03, 18.59], turn: 46.9, run: 11.9 },
    { storey: 0, at: [10.78, 72.39], turn: 117, run: 11.1 },
  ],
}

const LAMP = { y: 3.95, power: 4.4, reach: 9, colour: '#fff1e0' }
/** The seats, plants, pictures and lamps of the lobby: the kind, the place and where it looks. */
const SPA_THINGS = [
  ['spaBackdrop', [55.03, 54.9], 180, { w: 4.5 }], ['saltWall', [61.4, 57.4], 180, { w: 3.4 }], ['spaRelief', [48, 62.91], 0, { w: 4.4 }], ['spaRelief', [65.6, 60.15], 90, { w: 3.4 }],
  ['spaChair', [46.9, 62.2], 0], ['teaTable', [48, 62.1], 0], ['spaChair', [49.1, 62.2], 0], ['spaChair', [60.5, 58.1], 180], ['teaTable', [61.5, 58.1], 180], ['spaChair', [62.5, 58.1], 180],
  ['wickerSeat', [52.9, 62.1], 0, { top: LAMP.y }], ['treeShelf', [54.5, 62.91], 0], ['wickerSeat', [56.1, 62.1], 0, { top: LAMP.y }],
  ['paradisePlant', [51.4, 62.4], 0], ['paradisePlant', [44.9, 62.4], 0, { seed: 2 }], ['paradisePlant', [58.2, 57.95], 0, { seed: 4 }], ['paradisePlant', [65.05, 57.95], 0, { seed: 7, h: 2.2 }], ['paradisePlant', [41.6, 62.4], 0, { seed: 9 }],
  ['bubbleLamp', [55, 59.6], 0, { top: LAMP.y }],
  ...[[43.4, 57.4, 180], [48.9, 57.4, 180], [43.4, 62.91, 0], [57.4, 62.91, 0], [41.05, 58.9, -90], [41.05, 61.5, -90]].map(([u, v, turn]) => ['wallGlow', [u, v], turn]),
].map(([kind, at, turn, more]) => ({ kind, storey: 3, at, turn, ...more }))
const lampsOf = (k) => ceilingLamps(ringOf(HALL.storeys[k].sides), [...holesAbove(HALL, k), ...(HALL.storeys[k].islands ?? []).map(ringOf), ...HALL.shafts.filter(({ storey }) => storey === k).map(({ sides }) => ringOf(sides))], HALL.storeys[k].y, LAMP)

const bench = (at, turn = 0, storey = 0, w = 2.4) => ({ kind: 'slatBench', at, turn, storey, w })
const olive = (at, storey = 0) => ({ kind: 'oliveTree', at, storey })
const lampPost = (at, storey = 0) => ({ kind: 'lampPost', at, storey })
/** Corners of the wall to Turu street, to Riia street at the inner passage, and of the glass corner at Aleksandri street. */
const TURU = [[441.73, 353.51], [383.52, 287.49]]
const RIIA_WALL = [[360.58, 310.48], [339.69, 329]]
const CORNER = [[318.65, 352.47], [312.56, 357.86]]
const ALEKSANDRI = [[312.56, 357.86], [328.91, 376.42]]
const door = (wall, u, w, y) => ({ wall, u, w, y, h: 2.45, slides: true, colour: '#1b1c1d' })
const glass = (wall, u, w, h = 3) => ({ wall, u, w, h, y: FIRST + 0.15 })

export const KVARTAL = {
  name: 'kvartal',
  house: 317128512,
  /** The wall to Riia street, from the corner with Turu street. */
  wall: [[383.52, 287.49], [359.27, 308.98]],
  plan: [
    [99.44, 6.2], [91.38, 6.2], [91.38, 12.21], [82.47, 21.13], [57.17, 21.13], [57.17, 15.4], [52.01, 15.4], [49.48, 19.91], [35.9, 19.91], [35.9, 2.44], [32.43, 2.44], [32.43, 19.91], [23.9, 19.91], [15.37, 11.17], [10.87, 11.17],
    [10.87, 9.77], [0.37, 9.77], [0.37, 16.81], [7.4, 16.81], [7.4, 19.15], [25.68, 37.37], [25.68, 61.5], [7.31, 70.7], [0.37, 71.55], [0.37, 80.47], [7.31, 80.47], [41.05, 63.29], [74.41, 63.29], [74.41, 57.84], [65.98, 57.84],
    [65.98, 38.12], [99.44, 21.78],
  ],
  isSunk: true,
  rise: -1.04,
  height: HEIGHT,
  hall: HALL,
  doors: [
    door(TURU, 75.72, 2.2, NORTH), door(TURU, 73.32, 2.2, NORTH), door(TURU, 11.12, 1.8, SOUTH), door(TURU, 9.12, 1.8, SOUTH),
    door(RIIA_WALL, 1.73, 2.2, RIIA), door(CORNER, 5.85, 2.4, FIRST), door(ALEKSANDRI, 3.15, 2.2, FIRST),
  ],
  windows: [glass(CORNER, 2.5, 3.7), glass(ALEKSANDRI, 1.3, 1.2), glass(ALEKSANDRI, 5.6, 2.3), glass(ALEKSANDRI, 8.6, 2.2), glass(ALEKSANDRI, 11.9, 2.4)],
  colours: { floor: '#a39c94', frame: '#1b1c1d' },
  furniture: [
    // Floor 0.
    { kind: 'lampColumn', tall: true, at: [15.65, 20.85], h: 8.5, globes: [2.7, 7] },
    { kind: 'mat', at: [2.44, 13.24], turn: 90, w: 5, d: 2.2 }, { kind: 'mat', at: [2.44, 75.59], turn: 90, w: 5, d: 2.2 }, { kind: 'mat', at: [34.16, 3.57], w: 3, d: 1.6 },
    { kind: 'machine', at: [34.49, 55.49], turn: -90, text: 'SEB', colour: '#3f8a3a' }, { kind: 'machine', at: [34.49, 57.09], turn: -90, text: 'SWEDBANK', colour: '#d8702a' },
    { kind: 'lockers', at: [67.1, 58.22], turn: 180, w: 9, text: 'SMARTPOSTI' },
    { kind: 'kiosk', at: [55.9, 49.62], turn: 90, w: 5.8, d: 1.8, text: 'ITALIAN TASTE', colour: '#3f6b45' },
    { kind: 'carousel', at: [26.71, 25.35] },
    bench([42.17, 25.35]), bench([37.49, 25.35]), olive([39.83, 25.35]), { kind: 'bin', at: [43.96, 25.35] }, bench([31.21, 60.75], 26), lampPost([32.99, 59.34]), lampPost([48.27, 25.35]),
    { kind: 'liftDoors', at: [61.67, 62.91], w: 6.4 },
    { kind: 'sockShop', at: [52.53, 41.88], turn: -90, text: 'SOKISAHTEL' }, { kind: 'sockWall', at: [45.4, 49.15], turn: -90, w: 3.6, n: 0 }, { kind: 'sockWall', at: [47.3, 47.2], turn: 180, w: 3.4, n: 1 }, { kind: 'sockWall', at: [47.3, 51.1], w: 3.4, n: 2 },
    { kind: 'sockCorner', at: [52.6, 45.7], turn: -90 },
    { kind: 'slopedCeiling', at: [48.4, 52.93], turn: 90, w: 3.05, run: 18.2, y: 4.15, rise: DOWN }, { kind: 'closedDoor', at: [30.2, 52.93], turn: -90, text: 'PARKLA' },
    // Floor 1.
    { kind: 'lampColumn', storey: 1, tall: true, at: [91.19, 21.13], h: 8.6, globes: [2.7, 6.6] },
    ...[[57.45, 37.84], [57.45, 46.29], [57.45, 54.65]].map((at) => ({ kind: 'lampColumn', storey: 1, tall: true, at, h: 9, globes: [2.7, 7.4] })),
    { kind: 'planter', storey: 1, at: [91.19, 21.41], turn: 90, w: 7.4, y: 4.1 },
    { kind: 'blackStairs', storey: 1, tall: true, at: [97.56, 16.24], turn: 180 },
    { kind: 'glassScreen', storey: 1, at: [98.22, 12.68], w: 2.4 }, { kind: 'glassScreen', storey: 1, at: [94.1, 12.68], w: 1.1 },
    { kind: 'mat', storey: 1, at: [95.41, 9.48], w: 7, d: 4.6 },
    { kind: 'terrace', storey: 1, at: [85.29, 25.07], turn: 25.3 },
    { kind: 'kiosk', storey: 1, at: [79.94, 26.38], turn: 25.3, w: 5.6, d: 2.2, text: 'COFFEE IN', colour: '#5a3a28' },
    { kind: 'kiosk', storey: 1, at: [59.79, 41.5], turn: 90, w: 7.2, d: 3.4, text: 'BLENDER', colour: '#5f8f3c' },
    { kind: 'kiosk', storey: 1, at: [58.58, 57.84], w: 5.2, d: 4.6, text: 'BGL.', colour: '#26282a' },
    { kind: 'mailbox', storey: 1, at: [46.86, 34.74], turn: 90, text: 'JÕULUVANA' },
    { kind: 'hallTree', storey: 1, tall: true, at: [40.67, 34.79], r: 1.2, h: 5.6 },
    bench([60.92, 48.26], 90, 1), olive([60.92, 50.33], 1), bench([60.92, 52.39], 90, 1), bench([32.8, 62.63], 26, 1), olive([29.8, 64.04], 1), bench([27.18, 27.42], 46.9, 1), olive([70.29, 30.99], 1), lampPost([23.9, 31.92], 1),
    { kind: 'liftDoors', storey: 1, at: [61.01, 62.91], w: 6.4 },
    // Floor 2.
    { kind: 'kiosk', storey: 2, at: [55.48, 35.68], w: 6.4, d: 2.4, text: 'RENTALIER', colour: '#7a5a78' },
    bench([60.82, 44.13], 90, 2), olive([60.82, 46.2], 2), bench([60.82, 48.26], 90, 2), { kind: 'bin', storey: 2, at: [60.82, 50.14] }, lampPost([29.05, 44.13], 2), olive([29.05, 59.15], 2),
    { kind: 'liftDoors', storey: 2, at: [61.39, 62.91], w: 6.4 },
    // The lobby of the spa.
    { kind: 'closedDoor', storey: 3, at: [41.05, 60.2], turn: -90, text: 'V SPA' },
    { kind: 'liftDoors', storey: 3, at: [61.39, 62.91], w: 6.4 }, { kind: 'desk', storey: 3, at: [55, 56.2], turn: 180, w: 3.2, text: 'V SPA' }, olive([42.2, 58.4], 3), bench([46.2, 57.8], 180, 3), ...SPA_THINGS,
    { kind: 'lightDrop', tall: true, at: [56.14, 46.38], w: 5, d: 13, y: 21, low: 9 },
    { kind: 'lightDrop', tall: true, at: [40.67, 35.77], w: 13, d: 2.6, y: 13.8, low: 11.4 },
  ],
  lamps: [
    ...lampsOf(0), ...lampsOf(1), ...lampsOf(2),
    ...[[43.5, 60.2], [48, 60.2], [52.5, 60.2], [57, 60.2], [61, 60.2], [64.6, 60.2], [55, 56.4], [51.1, 56.5], [51.1, 51]].map((at) => ({ ...LAMP, at, y: SPA + LAMP.y, power: 8.5, colour: '#ffd6a6' })),
    { at: [61.4, 58.2], y: SPA + 1.6, power: 3, reach: 5, colour: '#ff9a45' }, { at: [55, 55.6], y: SPA + 2.9, power: 3, reach: 5, colour: '#ffca85' },
    // The passage to the car park.
    ...[[41, 0.9], [36.5, 0], [32, -0.6]].map(([u, y]) => ({ at: [u, 52.93], y, power: 5, reach: 8, colour: '#fff1e0' })),
    // The two halls that are higher than one floor.
    ...[[58.11, 40.38], [53.42, 43.19], [58.11, 46.48], [51.08, 48.36], [58.11, 52.58], [52.48, 53.05]].map((at) => ({ at, y: 16, power: 12, reach: 11 })),
    ...[[96.53, 16.9], [91.85, 19.72], [86.22, 23.47]].map((at) => ({ at, y: 12.6, power: 9, reach: 9 })),
  ],
  guests: [
    { storey: 3, at: [46.9, 62.15], turn: 0, seat: 0.43, act: 'sit', isWarm: true }, { storey: 3, at: [62.5, 58.15], turn: 180, seat: 0.43, act: 'sit', isWarm: true }, { storey: 3, at: [55.9, 57.3], turn: 10, act: 'talk' },
    { at: [42.17, 25.07], turn: 0, seat: 0.45, act: 'sit' }, { at: [37.11, 25.63], turn: 180, seat: 0.45, act: 'sit' }, { at: [31.09, 60.5], turn: 26, seat: 0.45, act: 'sit' },
    { at: [35.61, 55.49], turn: 90, act: 'idle' }, { at: [42.17, 55.96], turn: 90, act: 'talk' }, { at: [41.24, 55.96], turn: -90, act: 'talk' }, { at: [24.09, 25.35], turn: -90, act: 'idle' },
    { at: [50.42, 39.91], turn: 90, act: 'idle' }, { at: [53.05, 17.84], turn: 200, act: 'drink' },
    { storey: 1, at: [32.68, 62.38], turn: 26, seat: 0.45, act: 'sit' }, { storey: 1, at: [61.2, 48.26], turn: -90, seat: 0.45, act: 'sit' }, { storey: 1, at: [60.64, 52.39], turn: 90, seat: 0.45, act: 'sit' },
    { storey: 1, at: [83.8, 25.77], turn: -64.7, seat: 0.46, act: 'sit' }, { storey: 1, at: [85.15, 25.14], turn: 115.3, seat: 0.46, act: 'sit' }, { storey: 1, at: [86.95, 24.28], turn: 115.3, seat: 0.46, act: 'sit' },
    { storey: 1, at: [45.64, 34.84], turn: -90, act: 'idle' }, { storey: 1, at: [25.49, 35.02], turn: 90, act: 'talk' }, { storey: 1, at: [24.55, 34.84], turn: -90, act: 'talk' },
    { storey: 2, at: [61.11, 44.13], turn: -90, seat: 0.45, act: 'sit' }, { storey: 2, at: [29.05, 47.89], turn: 90, act: 'talk' }, { storey: 2, at: [28.12, 47.89], turn: -90, act: 'talk' },
  ],
  staff: [
    { storey: 3, at: [54.6, 55.45], turn: 180, act: 'serve', look: { apron: false } },
    { at: [55.9, 50.23], turn: 90, act: 'idle' }, { storey: 1, at: [79.94, 26.38], turn: 25.3, act: 'idle' }, { storey: 1, at: [59.79, 42.25], turn: 90, act: 'idle' }, { storey: 1, at: [58.58, 58.22], turn: 0, act: 'idle' },
  ],
  walkers: [
    ...[0, 17, 36, 52, 75, 98, 121].map((far) => ({ far, way: [[4.69, 12.21], [9.18, 11.46], [21.37, 22.35], [45.92, 22.91], [54.55, 28.17], [54.55, 53.52], [53.95, 53.52], [53.95, 29.58], [45.92, 27.79], [22.96, 27.79], [20.71, 23.85], [8.81, 12.39]] })),
    ...[4, 27, 48, 73, 101].map((far) => ({ far, way: [[2.34, 74.37], [10.22, 75.12], [29.15, 65.73], [38.43, 60.28], [70.29, 59.91], [70.29, 61.22], [45.92, 61.41], [39.36, 61.78], [29.8, 67.04], [10.87, 76.43], [2.34, 77.18]] })),
    ...[3, 25].map((far) => ({ far, way: [[34.86, 3.57], [34.86, 23.47], [33.46, 23.47], [33.46, 3.57]] })),
    ...[2, 21, 44, 63, 90, 117].map((far) => ({ storey: 1, far, way: [[92.6, 7.7], [92.6, 15.49], [82.01, 22.72], [74.51, 26.38], [61.57, 32.49], [28.12, 32.49], [28.12, 37.09], [48.27, 37.09], [60.92, 35.87], [64.95, 36.43], [74.51, 32.68], [82.01, 29.01], [88.57, 25.82], [89.03, 19.72], [95.41, 15.96], [95.41, 7.7]] })),
    ...[8, 33].map((far) => ({ storey: 1, far, way: [[64.2, 36.71], [64.2, 61.69], [54.73, 61.69], [54.73, 36.71]] })),
    ...[5, 30].map((far) => ({ storey: 1, far, way: [[46.86, 58.78], [35.99, 58.5], [22.96, 64.98], [22.96, 70.42], [37.96, 62.25], [46.86, 61.78]] })),
    ...[6, 38, 79].map((far) => ({ storey: 2, far, way: [[63.92, 31.46], [27.65, 31.46], [27.65, 61.5], [63.92, 61.5]] })),
    ...[20, 66].map((far) => ({ storey: 2, far, way: [[62.32, 60.09], [30.74, 60.09], [30.74, 32.86], [62.32, 32.86]] })),
  ],
}
