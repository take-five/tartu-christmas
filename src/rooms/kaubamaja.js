import { rectangle } from './mall/frames.js'
import { ceilingLamps } from './mall/lamps.js'
import { turned } from './mall/storeys.js'

/**
 * Tartu Kaubamaja from the doors on Küüni street. Names, places and sizes of the shops are from the plan of the house,
 * https://www.tartukaubamaja.ee/kontakt/keskuse-plaan/, and the materials are from the photo of the hall on
 * https://visittartu.com/?p=33230 and from the pages of the shops, all seen on 2026-12-25. GUESSES.md has what they do not show.
 */

/** The storeys have the numbers of the plan of the house. Number 0 with the food shops lies below Küüni street and level with Vabaduse avenue. */
const [FOOD, FIRST, SECOND, THIRD] = [0, 1, 2, 3]
/** The heights of the floors above the first one, and that of the glass roof. */
const LEVELS = [-3.9, 0, 5.07, 10.14]
const [HEIGHT, LOW_HEIGHT, TOP] = [3.9, 3.3, 16.6]

const [BLACK, PALE, GREY] = ['#1c1a19', '#efece4', '#4c4a47']

/** The plan of storey 0 is drawn a little wider than the house, so its far end is moved to the glass wall at Vabaduse avenue. */
const FOOD_SIDES = [
  { from: [41, 22.8] },
  { from: [41, 41] },
  { from: [42.6, 41] },
  { from: [42.6, 50.6] },
  { from: [47.2, 50.6], name: 'TOIDUMAAILM', kind: 'grocery', board: '#ed8823' },
  { from: [46.8, 63.5] },
  { from: [48.6, 63.5], name: 'MATSIMOKA', kind: 'cafe', board: BLACK },
  { from: [49.5, 67], name: 'TOIDUMAAILM', kind: 'grocery', board: '#ed8823' },
  { from: [52.5, 77.5], kind: 'grocery' },
  { from: [52.3, 84.5], kind: 'grocery' },
  { from: [51.7, 92.3] },
  { from: [51.6, 93.8], isStreet: true },
  { from: [56.8, 93.8] },
  { from: [56.9, 92.3], name: 'ELISA', kind: 'phones', board: '#1f3f9c' },
  { from: [57.8, 83.2], name: 'ESTONIAN MEAT HOUSE', kind: 'grocery', board: '#5a1f1c' },
  { from: [58, 80.2], name: 'KIKA', kind: 'goods', board: '#2f7a3a' },
  { from: [58.3, 75.3], name: 'MILEEDI', kind: 'flowers', board: PALE, sign: '#4f7a3c' },
  { from: [56.6, 69.7], name: 'SAIAPALEE TÜÜMIAN', kind: 'bakery', board: '#6d4a2e' },
  { from: [55, 64.7], name: 'TALUTURG', kind: 'grocery', board: '#2f5a36' },
  { from: [53.9, 60.8], name: 'SUSHI MEISTRID', kind: 'sushi', board: BLACK },
  { from: [53, 57], name: 'APOTHEKA', kind: 'pharmacy', board: '#1f7a4a' },
  { from: [53.8, 45.1], name: 'KINGAPROF', kind: 'goods', board: GREY },
  { from: [54.1, 40.4], isExit: true },
  { from: [50, 40.4] },
  { from: [50, 22.8], isExit: true },
]

/** Each side starts at `from` and ends where the next one starts. They go round clockwise, as seen from above by a person who enters. */
const FIRST_SIDES = [
  { from: [41, 0.5], name: 'SPRINGFIELD', kind: 'clothes', board: BLACK },
  { from: [40.2, 13.6] },
  { from: [40, 14.2], name: 'SPRINGFIELD', kind: 'clothes', board: BLACK },
  { from: [29.8, 14.2], name: 'TELE2', kind: 'phones', board: BLACK },
  { from: [23.3, 14.4], name: 'TELIA', kind: 'phones', board: '#6a2a8c' },
  { from: [13.8, 14.6] },
  { from: [13.8, 8.4], name: 'GUSTAV', kind: 'cafe', board: '#3a2c22' },
  { from: [3.5, 8.8] },
  { from: [3.5, 12.4] },
  { from: [0.5, 12.4], isStreet: true },
  { from: [0.5, 21.3], name: 'FLYING TIGER', kind: 'gifts', sign: '#1c1a19', board: '#f4f2ec' },
  { from: [7.6, 21.3], name: 'NS KING', kind: 'bags', board: '#7c1f24' },
  { from: [19.2, 20.8] },
  { from: [22, 20.6], name: 'YOLO', kind: 'clothes', sign: '#2f6fb5', board: PALE },
  { from: [26.7, 20.4], name: 'GARDEST', kind: 'flowers', board: '#2f5a36' },
  { from: [33.3, 20.1] },
  { from: [36.3, 22.4] },
  { from: [36.7, 22.7], name: 'EESTI JUVEEL', kind: 'jewellery', board: BLACK },
  { from: [36.9, 29.2], name: 'TOM TAILOR', kind: 'clothes', board: BLACK },
  { from: [37.1, 37], name: "women'secret", kind: 'clothes', sign: '#3f8f5a', board: PALE },
  { from: [37.4, 45], name: 'INSTRUMENTARIUM', kind: 'optics', sign: '#c23a2c', board: PALE },
  { from: [37.6, 50.6], name: 'INSTRUMENTARIUM', kind: 'optics', sign: '#c23a2c', board: PALE },
  { from: [37.7, 57.4], name: 'NAISTEMAAILM', kind: 'clothes', board: GREY },
  { from: [46, 57], name: 'ILUMAAILM', kind: 'beauty', board: GREY },
  { from: [54.5, 56.6], name: 'PRO OPTIKA', kind: 'optics', board: '#1f4f7d' },
  { from: [54.3, 50.8], name: 'CORTEFIEL', kind: 'clothes', board: BLACK },
  { from: [54, 36.2], name: 'GOLDTIME', kind: 'jewellery', board: BLACK },
  { from: [50.5, 29.2], name: 'C&C', kind: 'phones', board: BLACK },
  { from: [50.3, 22.1], name: 'TOMMY HILFIGER', kind: 'clothes', board: '#1b2540' },
  { from: [50.1, 13.1], name: 'BOOST', kind: 'cafe', board: '#3f7a3a' },
  { from: [49.9, 4.8] },
  { from: [49.9, 0.5], isStreet: true },
]
const SECOND_SIDES = [
  { from: [41.5, 0.5] },
  { from: [41.5, 6.6], name: 'MINIMELTS', kind: 'sweets', board: '#2f6fb5' },
  { from: [49.2, 6.6], kind: 'sweets' },
  { from: [49.3, 13.3] },
  { from: [41.7, 13.6], name: 'MYFITNESS', kind: 'empty', board: '#c2382e' },
  { from: [28, 14.1], kind: 'empty' },
  { from: [28.5, 26.2] },
  { from: [30, 26.1], kind: 'empty' },
  { from: [31, 29.6], kind: 'empty' },
  { from: [33.4, 37.8], name: "LEVI'S", kind: 'clothes', board: '#a3231f' },
  { from: [36, 46.8], name: 'TRIUMPH', kind: 'clothes', board: BLACK },
  { from: [38, 53.2], name: 'SAWERNA', kind: 'clothes', board: GREY },
  { from: [38.4, 60.9], name: 'MEESTEMAAILM', kind: 'clothes', board: GREY },
  { from: [54.2, 60.2], name: 'MOBIFIX', kind: 'phones', board: '#1f4f7d' },
  { from: [54.2, 56.6], name: 'TRUMAN BARBERSHOP', kind: 'hair', board: BLACK },
  { from: [54.2, 52.9], name: 'SOKISAHTEL', kind: 'clothes', board: PALE, sign: BLACK },
  { from: [54.3, 48.2], name: 'DENIM DREAM', kind: 'clothes', board: BLACK },
  { from: [54.3, 39.4], name: 'DENIM DREAM', kind: 'clothes', board: BLACK },
  { from: [54.3, 30.4], name: 'LEVI', kind: 'clothes', board: GREY },
  { from: [54.3, 19.3], name: 'HANSMARK', kind: 'bags', board: '#5a2f22' },
  { from: [54.3, 12.9], name: 'KAIRI VILDERSON', kind: 'clothes', board: PALE, sign: BLACK },
  { from: [58.9, 12.8], kind: 'clothes' },
  { from: [58.8, 4.5] },
  { from: [58.8, 0.5], isNight: true },
]
const THIRD_SIDES = [
  { from: [40.6, 0.5], name: 'APOLLO', kind: 'books', board: '#c2382e' },
  { from: [40.6, 15.8], kind: 'books' },
  { from: [32.9, 16.6], name: 'MÄNGUALA', kind: 'toys', board: '#3f8a3a' },
  { from: [33, 24.2], name: 'YUMCHA', kind: 'cafe', board: '#7a4a68' },
  { from: [33, 26.7], name: 'TOKUMARU', kind: 'sushi', board: BLACK },
  { from: [33, 37.2], kind: 'sushi' },
  { from: [17.9, 38.2] },
  { from: [17.9, 32.8], name: 'TOKUMARU', kind: 'sushi', board: BLACK },
  { from: [26, 32.5] },
  { from: [25.9, 27], name: 'MÄNGUALA', kind: 'toys', board: '#3f8a3a' },
  { from: [17.8, 27.2] },
  { from: [14.9, 27.3] },
  { from: [14.9, 32.8] },
  { from: [15.2, 40.6] },
  { from: [18.4, 40.5], name: 'XS MÄNGUASJAD', kind: 'toys', board: '#c2382e' },
  { from: [33, 39.9], name: 'XS MÄNGUASJAD', kind: 'toys', board: '#c2382e' },
  { from: [37.4, 55.4], kind: 'clothes' },
  { from: [37.7, 63], name: 'LASTEMAAILM', kind: 'clothes', board: GREY },
  { from: [45.5, 63], name: 'KODUMAAILM', kind: 'gifts', board: GREY },
  { from: [54.4, 62.6], kind: 'gifts' },
  { from: [54, 52.2], name: 'UNIVERSAAL UNIVERSUM', kind: 'gifts', board: '#2f4f6e' },
  { from: [53.9, 46.3], name: 'LIANN LÕNGAD', kind: 'gifts', board: '#7a4a68' },
  { from: [53.6, 38.7], name: 'CHARLOT', kind: 'clothes', board: GREY },
  { from: [53.4, 29.8], name: 'NORDBABY', kind: 'toys', board: '#6a8f86' },
  { from: [53, 16] },
  { from: [58, 15.7], kind: 'toys' },
  { from: [57.8, 8.3], kind: 'toys' },
  { from: [49.8, 8.7] },
  { from: [49.6, 0.5], isNight: true },
]
/** The doors to Uueturu street are this high above the floor, and the passage to them goes up. */
const UUETURU = 0.55
const SLOPES = [
  { ring: [[8.4, 8.6], [8.4, 21.27], [7.6, 21.3], [2, 21.3], [2, 12.4], [3.5, 12.4], [3.5, 8.8]], from: [8.4, 17], to: [2, 17], rise: UUETURU },
  { ring: [[2, 12.4], [2, 21.3], [0.5, 21.3], [0.5, 12.4]], from: [8.4, 17], to: [2, 17], rise: UUETURU },
]
/** The first floor without the slope. */
const FLAT = [...FIRST_SIDES.slice(0, 7).map(({ from }) => from), [8.4, 8.6], [8.4, 21.27], ...FIRST_SIDES.slice(12).map(({ from }) => from)]
/** The doors to Vabaduse avenue are this high above the food floor. */
const VABADUSE = 0.66
const FOOD_SLOPES = [
  { ring: [[52.3, 84.5], [51.7, 92.3], [56.9, 92.3], [57.671, 84.5]], from: [54, 84.5], to: [54, 92.3], rise: VABADUSE },
  { ring: [[51.7, 92.3], [51.6, 93.8], [56.8, 93.8], [56.9, 92.3]], from: [54, 84.5], to: [54, 92.3], rise: VABADUSE },
]
const FOOD_FLAT = [...FOOD_SIDES.slice(0, 10).map(({ from }) => from), [57.671, 84.5], ...FOOD_SIDES.slice(14).map(({ from }) => from)]
const ringOf = (sides) => sides.map(({ from }) => from)

/** The opening with the tree, and the one with the escalators, from [u, v] to [u, v]. */
const [ROUND_TREE, STAIRWELL] = [[41.6, 29.4, 48.6, 36.8], [43.75, 39.3, 46.85, 50]]
const LAMP = { y: 3.75, power: 8.5, reach: 9, colour: '#ffeed6' }
const lampsOf = (sides, storey, openings, lamp) => ceilingLamps(ringOf(sides), openings.map(rectangle), LEVELS[storey], { ...LAMP, ...lamp })

/** Things and people on one storey. */
const on = (storey, things) => things.map((thing) => ({ storey, ...thing }))
const COLUMNS = [[41, 38.4], [49.6, 38.4], [41, 46.4], [49.6, 46.4], [41, 54], [49.6, 54], [41, 28.6]]

/** The wall to Uueturu street, from Vabaduse avenue to Küüni street. */
const TOWN = [[300.165, 186.036], [229.805, 248.888]]
/** The wall to Vabaduse avenue, from Riia street to Uueturu street. */
const AVENUE = [[343.462, 234.762], [300.165, 186.036]]

export const KAUBAMAJA = {
  name: 'kaubamaja',
  house: 30235841,
  /** The wall below the deep roof, from Uueturu street to Riia street. */
  wall: [[229.805, 248.888], [274.224, 298.89]],
  /** The space inside the outer walls. The floors have walls of their own. */
  plan: [[0.5, 0.5], [66.3, 0.5], [64.4, 93.8], [0.5, 93.8]],
  isSunk: true,
  rise: 0.22,
  height: HEIGHT,
  hall: {
    top: TOP,
    skylight: { at: ROUND_TREE },
    openings: [{ storeys: [SECOND, THIRD], ring: turned(ROUND_TREE) }, STAIRWELL],
    storeys: [
      { y: LEVELS[FOOD], height: LOW_HEIGHT, sides: FOOD_SIDES, slopes: FOOD_SLOPES, flat: FOOD_FLAT },
      { y: LEVELS[FIRST], sides: FIRST_SIDES, slopes: SLOPES, flat: FLAT },
      { y: LEVELS[SECOND], sides: SECOND_SIDES },
      { y: LEVELS[THIRD], sides: THIRD_SIDES },
    ],
    escalators: [FOOD, FIRST, SECOND].map((storey) => ({ storey, at: [45.3, 39.2], run: 10.8 })),
  },
  doors: [
    { u: 43.9, w: 2.2, h: 2.5, slides: true, colour: '#2a2d2f' },
    { u: 47.3, w: 2.2, h: 2.5, slides: true, colour: '#2a2d2f' },
    ...[78.8, 75.9].map((u) => ({ wall: TOWN, u, w: 2.2, h: 2.4, y: UUETURU, slides: true, colour: '#2a2d2f' })),
    ...[12.02, 9.62].map((u) => ({ wall: AVENUE, u, w: 2, h: 2.4, y: LEVELS[FOOD] + VABADUSE, slides: true, colour: '#2a2d2f' })),
  ],
  windows: [{ u: 41.95, y: 0, w: 1.3, h: 2.5 }, { u: 45.6, y: 0, w: 0.9, h: 2.5 }, { u: 49.1, y: 0, w: 1.1, h: 2.5 }],
  colours: { floor: '#8f7c62', frame: '#33302c' },
  furniture: [
    { kind: 'lift', storey: FOOD, tall: true, at: [45.2, 26.4], h: LEVELS[THIRD] + HEIGHT - LEVELS[FOOD], floors: LEVELS.map((y) => y - LEVELS[FOOD]) },
    ...on(FOOD, [
      ...[1, 3, 5].map((k) => ({ kind: 'column', at: COLUMNS[k], h: LOW_HEIGHT, floor: '0' })),
      { kind: 'lockers', at: [41, 31], turn: -90, w: 7, text: 'SMARTPOSTI' }, { kind: 'machine', at: [50, 33], turn: 90, text: 'PARKIMINE', colour: '#1f4f7d' }, { kind: 'machine', at: [50, 31.6], turn: 90, text: 'PARKIMINE', colour: '#1f4f7d' },
      { kind: 'poster', at: [50, 27.4], turn: 90, text: 'RÕÕMSAID PÜHI', colour: '#1f4a35' }, { kind: 'poster', at: [47.7, 63.5], text: 'RÕÕMSAID PÜHI' },
      { kind: 'mallBench', at: [50.2, 59.6], turn: 90 }, { kind: 'mallBench', at: [55.2, 79.5], turn: 90 }, { kind: 'totem', at: [45.4, 32], text: 'JÕULUD', colour: '#1f4a35' },
      { kind: 'mat', at: [54.2, 93.05], w: 4.6, d: 1.2 }, { kind: 'garland', at: [54.2, 93.78], w: 4.8, y: 2.52 },
      { kind: 'crossing', at: [47.9, 37], w: 4, y: 3.2 }, { kind: 'crossing', at: [50.4, 48.5], w: 6, y: 3.2 }, { kind: 'crossing', at: [50.2, 57.4], w: 5.8, y: 3.2 }, { kind: 'crossing', at: [52.6, 67.2], w: 5.6, y: 3.2 }, { kind: 'crossing', at: [55.2, 77], w: 5.2, y: 3.2 },
    ]),
    ...[FIRST, SECOND, THIRD].flatMap((storey) => COLUMNS.map((at) => ({ kind: 'column', at, storey, h: HEIGHT, floor: `${storey}` }))),
    ...on(FIRST, [
      { kind: 'hallTree', tall: true, at: [45.1, 33.2] },
      { kind: 'armchair', at: [42.4, 33.6], turn: 90 },
      { kind: 'arch', at: [42.3, 33.6], turn: 90 },
      { kind: 'hanging', at: [45.1, 33.1], w: 6.2, d: 6.6, y: LEVELS[THIRD] + HEIGHT, low: 7.4, count: 46 },
      { kind: 'machine', at: [35.55, 21.82], turn: -37.5, text: 'SEB', colour: '#3f8a3a' },
      { kind: 'machine', at: [34.35, 20.91], turn: -37.5, text: 'VALUUTA', colour: '#2c4a72' },
      { kind: 'desk', at: [41.6, 49.5], turn: 90, w: 2.6, text: 'KINGITUSTE PAKKIMINE', gifts: true },
      { kind: 'desk', at: [45.3, 53.9], turn: 0, w: 3, text: 'INFO  PILETILEVI' },
      { kind: 'mat', at: [45.5, 1.9], w: 7.8, d: 2.4 },
      { kind: 'mat', at: [1.25, 17], turn: 90, w: 6, d: 1.3 },
      { kind: 'garland', at: [45.45, 0.52], turn: 180, w: 8.6, y: 2.95 },
      ...[42.9, 45.6, 48.4].map((u) => ({ kind: 'wreath', at: [u, 0.52], turn: 180, y: 3.35 })),
      { kind: 'poster', at: [49.88, 2.7], turn: 90, text: 'RÕÕMSAID PÜHI' }, { kind: 'poster', at: [20.6, 20.68], text: 'RÕÕMSAID PÜHI', colour: '#1f4a35' },
      ...[[45.2, 9], [45.2, 17.6]].map((at) => ({ kind: 'mallBench', at, turn: 90 })),
      { kind: 'mallBench', at: [32, 17.4] }, { kind: 'mallBench', at: [22, 17.6] }, { kind: 'mallBench', at: [12, 17.8] },
      { kind: 'mallBench', at: [52.9, 43], turn: 90 },
      { kind: 'totem', at: [45.2, 13.2], text: 'JÕULUD' },
      { kind: 'totem', at: [27, 17.5], turn: 90, text: 'JÕULUD', colour: '#1f4a35' },
      { kind: 'crossing', at: [45.4, 5], w: 8.9, y: 3.8 }, { kind: 'crossing', at: [45.3, 11.5], w: 9.4, y: 3.8 },
      { kind: 'crossing', at: [45.2, 20.5], w: 9.4, y: 3.8 },
      ...[34, 25, 16, 8].map((u) => ({ kind: 'crossing', at: [u, 17.5], turn: 90, w: 5.7, y: 3.8 })),
      { kind: 'crossing', at: [39.4, 34], w: 4.2, y: 3.8 }, { kind: 'crossing', at: [39.4, 42.5], w: 3.8, y: 3.8 },
      { kind: 'crossing', at: [51.8, 42.5], w: 4.2, y: 3.8 }, { kind: 'crossing', at: [46, 52.2], w: 15, y: 3.8 },
    ]),
    ...[SECOND, THIRD].flatMap((storey) => [
      { kind: 'mallBench', storey, at: [45.3, 19.6] }, { kind: 'mallBench', storey, at: [52.7, 43], turn: 90 }, { kind: 'mallBench', storey, at: [46, 55.2] },
      { kind: 'crossing', storey, at: [46, 53], w: 15, y: 3.8 }, { kind: 'crossing', storey, at: [51.8, 42.5], w: 3.8, y: 3.8 },
      { kind: 'totem', storey, at: [42.6, 23.6], text: 'JÕULUD', colour: storey === THIRD ? '#1f4a35' : '#8e1f24' },
    ]),
    ...on(SECOND, [
      { kind: 'crossing', at: [51.8, 10], w: 4.6, y: 3.8 }, { kind: 'crossing', at: [50, 3.4], w: 9, y: 3.8 }, { kind: 'crossing', at: [37.6, 34], w: 6, y: 3.8 },
      { kind: 'mallBench', at: [32.4, 20], turn: 90 }, { kind: 'mallBench', at: [47, 1.6] }, { kind: 'totem', at: [55.6, 1.8], text: 'JÕULUD' },
      { kind: 'poster', at: [45.5, 13.45], text: 'RÕÕMSAID PÜHI', turn: 180 }, { kind: 'poster', at: [41.5, 3.6], turn: -90, text: 'RÕÕMSAID PÜHI', colour: '#1f4a35' },
    ]),
    ...on(THIRD, [
      { kind: 'crossing', at: [45.2, 5], w: 8.6, y: 3.8 }, { kind: 'crossing', at: [37, 21], w: 7.6, y: 3.8 }, { kind: 'crossing', at: [26, 38.9], turn: 90, w: 2.2, y: 3.8 }, { kind: 'crossing', at: [21, 29.8], turn: 90, w: 5, y: 3.8 },
      { kind: 'mallBench', at: [47.6, 2.2] }, { kind: 'mallBench', at: [56.6, 12], turn: 90 }, { kind: 'mallBench', at: [20.6, 28.2] },
      { kind: 'poster', at: [14.9, 30], turn: -90, text: 'RÕÕMSAID PÜHI' }, { kind: 'poster', at: [53.2, 23], turn: 90, text: 'RÕÕMSAID PÜHI', colour: '#1f4a35' },
    ]),
  ],
  lamps: [
    // The rows of ceiling lamps miss a narrow passage and the far end of the upper floors.
    ...[16.4, 19.6, 23].map((u) => ({ ...LAMP, at: [u, 29.8], y: LEVELS[THIRD] + LAMP.y, power: 11 })),
    ...[SECOND, THIRD].flatMap((storey) => [40, 44.6, 49.2, 52.4].map((u) => ({ ...LAMP, at: [u, 59.8], y: LEVELS[storey] + LAMP.y, power: 9 }))),
    ...lampsOf(FOOD_SIDES, FOOD, [STAIRWELL], { y: 3.15, power: 7 }), ...lampsOf(FIRST_SIDES, FIRST, [STAIRWELL]),
    ...[[SECOND_SIDES, SECOND], [THIRD_SIDES, THIRD]].flatMap(([sides, storey]) => lampsOf(sides, storey, [ROUND_TREE, STAIRWELL], { power: 11 })),
    { at: [45.1, 30.9], y: 2, power: 7, reach: 7 }, { at: [45.1, 35.5], y: 2, power: 7, reach: 7 }, { at: [43, 33.2], y: 4, power: 7, reach: 7 }, { at: [47.2, 33.2], y: 4, power: 7, reach: 7 },
  ],
  guests: [
    ...on(FOOD, [
      { at: [50.2, 59.1], turn: 90, seat: 0.45, act: 'sit' }, { at: [55.2, 80], turn: 90, seat: 0.45, act: 'sit' }, { at: [42.2, 30.4], turn: 90, act: 'idle' },
      { at: [53, 40.9], turn: 20, act: 'talk' }, { at: [53.3, 41.8], turn: 200, act: 'talk' }, { at: [56.1, 70.4], turn: -110, act: 'drink' },
    ]),
    ...on(FIRST, [
      { at: [45.2, 8.6], turn: 90, seat: 0.45, act: 'sit' }, { at: [45.2, 9.5], turn: 90, seat: 0.45, act: 'sit' },
      { at: [32.4, 17.4], turn: 0, seat: 0.45, act: 'sit' }, { at: [52.9, 43.4], turn: 90, seat: 0.45, act: 'sit' },
      { at: [40.5, 33], turn: -90, act: 'idle' }, { at: [40.6, 34.2], turn: -75, act: 'talk' }, { at: [48.4, 33.9], turn: 90, act: 'idle' },
      { at: [36.1, 21.1], turn: 142.5, act: 'idle' }, { at: [52.6, 37.6], turn: -148, act: 'talk' }, { at: [53.1, 38.4], turn: 32, act: 'drink' },
      { at: [41.3, 9.6], turn: 90, act: 'idle' }, { at: [25.6, 15.2], turn: 0, act: 'idle' }, { at: [45, 52.9], turn: 180, act: 'talk' },
      { at: [40.6, 49.7], turn: -90, act: 'idle' },
    ]),
    { storey: SECOND, at: [45.8, 19.6], turn: 0, seat: 0.45, act: 'sit' }, { storey: SECOND, at: [35.4, 41], turn: -90, act: 'idle' }, { storey: SECOND, at: [46.6, 1.6], turn: 0, seat: 0.45, act: 'sit' }, { storey: SECOND, at: [44.6, 5.4], turn: 180, act: 'idle' }, { storey: SECOND, at: [48.2, 24.4], turn: 160, act: 'talk' }, { storey: SECOND, at: [48.6, 23.6], turn: -20, act: 'drink' },
    { storey: THIRD, at: [44.8, 19.6], turn: 0, seat: 0.45, act: 'sit' }, { storey: THIRD, at: [52.4, 33.6], turn: 90, act: 'idle' }, { storey: THIRD, at: [41.8, 8], turn: -90, act: 'idle' }, { storey: THIRD, at: [22.4, 31.4], turn: 0, act: 'drink' },
  ],
  staff: on(FIRST, [
    { at: [42.3, 49.5], turn: 90, act: 'serve', look: { apron: false } }, { at: [45.6, 54.6], turn: 0, act: 'idle', look: { apron: false } },
  ]),
  walkers: [
    ...[0, 21].map((far) => ({ storey: SECOND, far, way: [[51, 16], [51, 4.6], [44, 4.6], [44, 2.9], [53, 2.9], [53, 16]] })),
    { storey: SECOND, far: 0, way: [[40, 15.4], [30, 15.8], [30, 24], [34, 24.4], [36, 34], [39, 34]] },
    { storey: THIRD, far: 8, way: [[42.5, 16], [42.5, 3.4], [47.6, 3.4], [47.8, 16]] },
    { storey: THIRD, far: 20, way: [[35, 38], [17.2, 38.8], [17, 29.6], [24.6, 29.6], [24.6, 31], [15.9, 31], [15.9, 39.8], [35, 39.1]] },
    ...[0, 22, 44, 63, 84].map((far) => ({ storey: FOOD, far, way: [[48, 42.5], [48.2, 57], [48.6, 61.5], [51, 65.5], [53.7, 74], [53.7, 86], [55.9, 86], [56.6, 77], [54.2, 68], [52, 58.6], [51.9, 47], [51.2, 42.5]] })),
    ...[0, 13, 31, 47, 62, 83, 104].map((far) => ({ storey: FIRST, far, way: [[47.6, 4], [47.8, 24], [50, 31.8], [51.2, 38], [51, 51.8], [45, 51.9], [39.3, 51.6], [39.1, 30], [39.2, 24.5], [42.7, 13.5], [42.9, 4]] })),
    ...[5, 24, 44, 61].map((far) => ({ storey: FIRST, far, way: [[37.6, 16], [6.5, 16], [6.5, 19.5], [36.6, 18.9]] })),
    ...[[SECOND, 6], [SECOND, 40], [SECOND, 66], [THIRD, 22], [THIRD, 58]].map(([storey, far]) => ({ storey, far, way: [[48.6, 17], [48.3, 27.6], [50.9, 32.6], [51.1, 51.6], [39.3, 51.6], [39.2, 26], [41.4, 17]] })),
  ],
}
