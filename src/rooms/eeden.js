import { ceilingLamps } from './mall/lamps.js'
import { holesIn, ringOf, turned } from './mall/storeys.js'

/**
 * Shopping centre Eeden. The names, the shapes of the shops, the entrances and the places of the escalators and lifts are from the
 * plan of the house, https://www.eeden.ee/majaplaan/, laid over the city map. The colours of the signs, floors and ceilings are from
 * the photos of the shops there. The entrance hall and the Christmas decoration are from the photos at
 * https://visittartu.com/objekt/eeden-shopping-and-leisure-centre/. All were seen on 2026-12-25. GUESSES.md has what they do not show.
 */
const [HEIGHT, SECOND] = [3.8, 4.95]
const [WHITE, RED, GREEN, YELLOW, ORANGE, GOLD, BLUE] = ['#f4f3ee', '#d8232a', '#2fb457', '#f2d024', '#f07a1c', '#a8862e', '#1f4fc0']
const [BLACK, NAVY, TEAL, PURPLE, LIME] = ['#1b1c1e', '#1d2c5a', '#1f8f94', '#5a2a86', '#8fbf2f']

/** A shop with a lit box of the colour `box` above its door, or with letters on a wall where it has none. */
const shop = (from, name, kind, sign = WHITE, box, tone, height) => ({ from, name, kind, sign, ...(box && { box }), ...(tone && { tone }), ...(height && { height }) })
const pane = (from, kind, tone) => ({ from, kind, ...(tone && { tone }) })
const wall = (from, tone) => ({ from, ...(tone && { tone }) })
const street = (from) => ({ from, isStreet: true })

/** Each side starts at `from` and ends where the next one starts. They go round clockwise, as seen from above. */
const FIRST_SIDES = [
  street([6.28, 0.45]), wall([0.45, 0.45]),
  shop([0.1, 6], 'PIZZAKIOSK', 'cafe', WHITE, RED), shop([-7.1, 1.3], 'KRABA', 'gifts', WHITE, NAVY), pane([-9.3, 3.7], 'grocery'),
  shop([-9.5, 7.7], 'PEPCO', 'clothes', WHITE, BLUE), pane([-7, 12.5], 'clothes'), wall([-3.1, 14.7]),
  pane([-0.2, 14.8], 'empty'), shop([-0.46, 21.3], 'PERE OPTIKA', 'optics', WHITE, GREEN), shop([-0.69, 26.9], 'HANDYMANN', 'gifts', YELLOW, BLACK),
  shop([-1.11, 37.4], 'VEIPLAND', 'gifts', WHITE, TEAL), shop([-1.44, 45.7], 'ALZGAMER', 'phones', ORANGE, BLACK),
  wall([-1.8, 54.4]), wall([-3.6, 54.5]), wall([-3.8, 59.6]), wall([-3, 59.6]), shop([-2.1, 61], 'AVANCIA', 'hair', WHITE, '#2f6fa8'), shop([-2.2, 63.7], 'MYSUSHI', 'restaurant', WHITE, BLACK),
  // The older part of the house has walls of a light brown.
  wall([-3.8, 70.5], 'tan'), wall([-8.7, 70.3], 'tan'), shop([-8.8, 72.9], 'BROWBAR', 'beauty', BLACK, WHITE, 'tan'), wall([-12.9, 72.7], 'tan'),
  shop([-13.1, 72.7], 'EVELIN KOSMEETIKA', 'beauty', WHITE, '#b0306a', 'tan'), shop([-19.1, 72.1], 'ROMA GOLD', 'jewellery', GOLD, WHITE, 'tan'), shop([-23.5, 71.5], 'KAMEE EHE', 'jewellery', GOLD, BLACK, 'tan'),
  shop([-28.6, 69.8], 'HANDYMANN', 'gifts', YELLOW, BLACK, 'tan'), shop([-35.1, 63], 'LOODUSE ABI', 'pharmacy', WHITE, GREEN, 'tan'), pane([-38, 61], 'gifts', 'tan'), shop([-40.9, 60.2], 'KOLLERI', 'gifts', WHITE, RED, 'tan'),
  shop([-41.1, 56.9], 'COOP MAKSIMARKET', 'grocery', WHITE, '#0f6fb8', 'tan', 0.4), wall([-62.4, 45.1], 'tan'),
  shop([-62.9, 44.8], 'CHOPSTICKS', 'restaurant', WHITE, RED, 'tan'), pane([-65.4, 49.1], 'restaurant', 'tan'), shop([-67.8, 51.8], 'HESBURGER', 'restaurant', RED, WHITE, 'tan', 0.4),
  wall([-67.8, 61.5], 'tan'), wall([-71.4, 61.3], 'tan'), wall([-71.5, 65], 'tan'), street([-80.13, 64.7]),
  pane([-80.47, 74.6], 'hall', 'tan'), wall([-77.5, 74.95], 'tan'), shop([-76.9, 75], 'VASULA LIHAPOOD', 'grocery', WHITE, '#a3242c', 'tan'), wall([-70.8, 75.4], 'tan'),
  shop([-70.1, 75.4], 'APOTHEKA', 'pharmacy', RED, WHITE, 'tan'), wall([-60.4, 75.4], 'tan'), shop([-59.8, 76.1], 'JYSK', 'gifts', WHITE, '#1f3f8f', 'tan', 0.45), shop([-46, 77.8], 'PULLOVERI POOD', 'clothes', WHITE, '#7a2436', 'tan'), wall([-42.1, 78.3], 'tan'),
  shop([-41.5, 78.4], 'GAIA', 'pharmacy', WHITE, LIME, 'tan'), wall([-33.4, 79.4], 'tan'), shop([-32.9, 79.5], 'OPTIUM', 'optics', BLACK, WHITE, 'tan'), wall([-28.5, 79.9], 'tan'),
  shop([-27.9, 79.9], 'INSTRUMENTARIUM', 'optics', WHITE, RED, 'tan'), wall([-21.7, 80.1], 'tan'), shop([-21.2, 80.2], 'CHARLOT', 'clothes', WHITE, BLACK, 'tan'), wall([-15.9, 80.4], 'tan'),
  shop([-15.4, 80.4], 'OMNIVA', 'hall', WHITE, ORANGE, 'tan'), wall([-9.5, 80.6]), shop([-5.2, 81.4], 'SOODUKAS', 'clothes', PURPLE, YELLOW), wall([-1.4, 81.5]), shop([-0.8, 81.6], 'TERVISE ABI', 'pharmacy', WHITE, GREEN), wall([2.8, 81.7]),
  // The passage to the doors on the side of the river.
  wall([3.1, 81.2]), wall([15.1, 100.7]), street([14.93, 113.9]), wall([20.8, 114.17]), wall([21.2, 105.4]),
  shop([16.9, 97.9], 'WC', 'hall', WHITE, '#3f5f7f'), wall([12.3, 91]), shop([12.2, 90.3], 'LUKUD VÕTMED', 'gifts', BLACK, YELLOW), shop([8.9, 85.1], 'KINGSEPP', 'gifts', WHITE, '#6a3f26'), wall([6.9, 82]),
  shop([6.1, 81.7], 'WEEKEND', 'clothes', WHITE, ORANGE), wall([3.6, 72.9]),
  shop([3.52, 72.3], 'SPORTLAND OUTLET', 'clothes', WHITE, BLACK, undefined, 0.4), wall([4.79, 39.3]), shop([4.8, 39], 'PETCITY', 'grocery', WHITE, '#3f8f3f'), wall([5.24, 27.6]),
  shop([5.26, 27.1], 'EVELATUS', 'phones', WHITE, NAVY), wall([5.4, 23.3]), shop([5.43, 22.7], 'TELEPOINT', 'phones', WHITE, ORANGE), wall([5.7, 15.7]), shop([5.71, 15.4], 'KLICK', 'phones', WHITE, RED), pane([6.05, 6.4], 'empty'),
]

const SECOND_SIDES = [
  street([6.45, 0.45]), wall([0.45, 0.45]),
  shop([-1.2, 27.3], 'SINSAY', 'clothes', WHITE, undefined, 'dark', 0.4), wall([-1.9, 44.9]), shop([-1.95, 45.6], 'DUBSTAR', 'clothes', WHITE, BLACK), wall([-2.5, 62.4]),
  shop([-4.3, 66.4], 'RETROKOHVIK', 'cafe', '#f2e2c0', '#5a2f22'), wall([-20.7, 65.8]), shop([-21.5, 65.8], 'TERRANOVA', 'clothes', WHITE, undefined, 'dark', 0.4), pane([-36.4, 65.3], 'clothes', 'dark'), wall([-43.8, 60.7]),
  shop([-44.4, 60.4], 'OHOO OUTLET', 'clothes', WHITE, undefined, 'dark', 0.42), wall([-56.8, 53.3], 'dark'),
  pane([-57.1, 52.6], 'clothes', 'dark'), shop([-61.6, 49.7], 'BEAUVIAR', 'clothes', BLACK, '#e8cf5a', 'dark'), wall([-65.1, 42.1]), shop([-61, 34.8], 'FITLIFE', 'hall', WHITE, BLACK), wall([-63.2, 33.5]),
  shop([-66.7, 39.6], 'SUNPLANET', 'beauty', YELLOW, BLUE), wall([-72.2, 41]), wall([-73.4, 39.7]), wall([-79.1, 39.5]), wall([-79.4, 48.7]), wall([-73.6, 48.9]), wall([-73.4, 42.8]),
  pane([-67.8, 43], 'empty'), pane([-65.7, 47.8], 'empty'), wall([-65.9, 54.1]), wall([-66.2, 61.8]), wall([-67.5, 65.1]), wall([-76.3, 64.9]), wall([-76.3, 68.9]),
  // The passage to the car park is closed.
  { from: [-80.2, 68.9], isExit: true },
  shop([-80.4, 74.8], 'NTREND', 'gifts', WHITE, NAVY), pane([-69.4, 75.4], 'gifts'), pane([-65.4, 78.3], 'gifts'), pane([-60.4, 76.2], 'gifts'), shop([-56.7, 82.1], 'NTREND', 'gifts', WHITE, NAVY), pane([-51.8, 79], 'gifts'),
  shop([-47.5, 83.1], 'KARUPOEG PUHH', 'gifts', RED, YELLOW), pane([-43, 79.9], 'gifts'), shop([-38.9, 83.4], 'DENIM DREAM', 'clothes', WHITE, BLACK), pane([-35.1, 79.9], 'clothes'),
  pane([-30.4, 82.6], 'empty'), pane([-20.7, 71.7], 'empty'), wall([-5.3, 72.9]), shop([-0.7, 73], 'CHI', 'restaurant', WHITE, RED, 'dark'), shop([19.4, 73.9], 'APOLLO KINO', 'hall', ORANGE, undefined, 'dark', 0.42),
  street([44.35, 74.5]), shop([44.4, 70.1], 'DEICHMANN', 'bags', GREEN, undefined, undefined, 0.42), pane([4.5, 68.7], 'bags'), shop([5.1, 57], 'RADEMAR OUTLET', 'clothes', GREEN, undefined, undefined, 0.42), wall([7.1, 1.5]),
]

/** The hall with the glass roof lies across the rest of the house. `along` metres go up its escalator, and `beside` metres go to the right of that way. */
const TURN = 60.93
const [SIN, COS] = [Math.sin((TURN * Math.PI) / 180), Math.cos((TURN * Math.PI) / 180)]
const atrium = (along, beside) => [along * SIN + beside * COS, along * COS - beside * SIN]
/** A piece with this turn stands along the hall and looks at its right side. */
const ALONG = TURN - 90
const ROOF = [-87.1, -24, -78.2, 1]

const HALL = {
  look: 'garden',
  top: 10.75,
  skylight: { at: ROOF, turn: TURN, eaves: 1.2, bars: 14 },
  openings: [
    { storeys: [1], ring: [[-0.75, 29], [4.2, 29], [5.3, 0.8], [0.8, 0.8]] },
    { storeys: [1], ring: turned(ROOF, TURN) },
  ],
  storeys: [
    { y: 0, sides: FIRST_SIDES, islands: [[
      shop([-63, 66.8], 'PRO KOSMEETIKA', 'beauty', PURPLE, WHITE), shop([-62.8, 60.3], 'PRO KOSMEETIKA', 'beauty', PURPLE, WHITE), wall([-54.1, 59]), pane([-52.2, 59.6], 'beauty'), shop([-52.2, 67.1], 'PRO KOSMEETIKA', 'beauty', PURPLE, WHITE),
    ]] },
    { y: SECOND, sides: SECOND_SIDES },
  ],
  escalators: [{ storey: 0, at: [1.4, 18], run: 11, isOpenBelow: true }, { storey: 0, at: atrium(-10, -81), turn: TURN, run: 11, isOpenBelow: true }],
}

const LAMP = { y: 3.5, power: 9, reach: 10, colour: '#ffeeda' }
const lampsOf = (k) => ceilingLamps(ringOf(HALL.storeys[k].sides), holesIn(HALL, k + 1), HALL.storeys[k].y, LAMP)

/** The glass front at the corner. The room is measured from it. */
const TOWER = [[1649.1, 724], [1645.9, 718.2]]
/** The wall on the side of the river. */
const WEST = [[1527.3, 742.5], [1561.9, 798.9]]
/** The wall to the car park house. */
const SOUTH = [[1596.1, 846.8], [1671.7, 801.7]]
/** The glass at the end of the passage to the cinema. */
const CORNER = [[1570.7, 715.7], [1563, 720.4]]
const door = (wall, u, w, h) => ({ wall, u, w, h, slides: true, colour: '#23272d' })

const tall = { tall: true, h: SECOND + HEIGHT }
const bench = (at, turn = 0, storey = 0, w = 2.2) => ({ kind: 'slatBench', at, turn, storey, w })
const fir = (at, storey = 0, h = 3.1) => ({ kind: 'ballTree', at, storey, h })
const gift = (at, y, size, options) => ({ kind: 'hangingGift', at, y, size, ...options })

export const EEDEN = {
  name: 'eeden',
  house: 734874,
  wall: TOWER,
  plan: [
    [6.45, 0.45], [0.45, 0.45], [0.1, 5.9], [-7.1, 1.15], [-9.5, 3.6], [-9.75, 7.8], [-7.2, 12.7], [-3.3, 15], [-1, 15], [-1.4, 27], [-2.2, 45], [-2.3, 54.2], [-3.8, 54.3], [-4, 61], [-4.5, 65.9],
    [-21, 65.4], [-32, 65.1], [-35.3, 62.6], [-38, 60.6], [-40.7, 59.9], [-40.9, 56.6], [-62.3, 44.7], [-64.8, 42], [-60.6, 34.7], [-63.2, 33.2], [-66.9, 39.3], [-72.2, 40.7], [-73.4, 39.4], [-79.2, 39.3],
    [-80.13, 64.7], [-80.48, 74.9], [-69.4, 75.6], [-65.4, 78.6], [-60.4, 76.6], [-56.7, 82.4], [-51.8, 79.3], [-47.5, 83.4], [-43, 80.2], [-38.9, 83.7], [-35.1, 80.2], [-30.4, 82.9], [-27, 80.2], [-9.3, 81], [-5.2, 81.7], [2.9, 82],
    [14.93, 100.6], [14.93, 113.9], [20.8, 114.17], [21.4, 105.4], [17.1, 97.8], [12.5, 90.9], [12.4, 90.1], [7.1, 81.8], [6.3, 81.6], [4.4, 74.9], [44.35, 74.5], [44.4, 70.1], [5, 68.4], [7.1, 1.5],
  ],
  rise: 0.3,
  height: HEIGHT,
  hall: HALL,
  doors: [door(TOWER, 3.4, 2.2, 2.25), door(WEST, 25.3, 1.4, 2.1), door(WEST, 26.9, 1.4, 2.1), door(SOUTH, 38.4, 2.4, 2.25)],
  windows: [
    ...[1.4, 5.5].map((u) => ({ wall: TOWER, u, w: 1.2, y: 0.12, h: 3.5, panes: 'pair' })),
    ...[1.85, 4.15].map((u) => ({ wall: TOWER, u, w: 2.2, y: SECOND + 0.55, h: 2.45, panes: 'pair' })),
    { wall: CORNER, u: 7.3, w: 2.8, y: SECOND + 0.15, h: 3.1, panes: 'pair' },
  ],
  colours: { floor: '#e6e5e1', frame: '#3c4248' },
  furniture: [
    // The entrance hall.
    { kind: 'mat', at: [3.4, 1.9], w: 3.2, d: 2 }, { kind: 'totem', at: [1.1, 4.8], turn: 15, colour: '#6f6a5e' },
    { kind: 'lightCurtain', at: [2.7, 9], w: 3.8, d: 13, y: SECOND + HEIGHT, low: 4.4, count: 44 },
    gift([2.4, 7], 6.4, 1.3, { isWire: true, turn: 20 }), gift([3.7, 11.4], 5.7, 0.9, { isWire: true, turn: 65 }), gift([1.6, 13.2], 7.1, 1, { turn: 40 }), gift([3.6, 3.9], 6.9, 0.75, { turn: 10 }),
    { kind: 'kiosk', at: [1.4, 26.7], w: 2.5, d: 2.3, text: '', colour: '#7a4326' }, { kind: 'globes', at: [3.15, 26.7], turn: 90, w: 2.2, y: 3.75 },
    bench([1.7, 36], 90), bench([1.7, 47], 90), { kind: 'bin', at: [1.7, 38.2] }, fir([1.6, 41.6]), bench([1.3, 64], 90),
    { kind: 'steelLift', at: [-3.7, 57.1], turn: -92.2 },
    { kind: 'kiosk', at: [-0.4, 75.5], w: 1.9, d: 1.5, text: '', colour: '#3a3f46' },
    { kind: 'machine', at: [-7.4, 81], turn: -10.5, text: 'SWEDBANK', colour: '#d8702a' }, { kind: 'machine', at: [-6.3, 81.2], turn: -10.5, text: 'SWEDBANK', colour: '#d8702a' },
    // The passage to the river.
    { kind: 'lockers', at: [6.18, 86.2], turn: -58.4, w: 3.2, text: 'SMARTPOSTI' }, { kind: 'mat', at: [16.6, 112.8], w: 3, d: 1.8 },
    // The older part, with the hall below the glass roof.
    bench([-18, 76.4]), bench([-26, 76], 0), fir([-22, 76.3]), { kind: 'bin', at: [-19.8, 76.4] },
    ...[[-24.3, -77.9], [1.3, -77.9], [1.3, -87.4], [-24.3, -87.4]].map(([a, b]) => ({ kind: 'whitePost', at: atrium(a, b), turn: ALONG, ...tall })),
    { kind: 'lid', at: [0, 0], points: [[-63, 66.8], [-52.2, 67.1], [-52.2, 59.6], [-54.1, 59], [-62.8, 60.3]], y: HEIGHT },
    { kind: 'machine', at: atrium(-2, -81.05), turn: ALONG + 180, text: 'SEB', colour: '#3f8a3a' }, { kind: 'machine', at: atrium(-2, -80.95), turn: ALONG, text: 'LUMINOR', colour: '#4a2a4a' },
    { kind: 'kiosk', at: atrium(-4.4, -78.1), turn: ALONG, w: 3, d: 1.9, text: 'SÕÕRIKUMEISTRID', colour: '#c9487a' },
    { kind: 'kiosk', at: [-73.4, 66.4], w: 2.2, d: 1.9, text: 'KELLASSEPP', colour: '#2b3340' }, { kind: 'steelLift', at: [-71.44, 63.3], turn: -91.5 },
    { kind: 'mat', at: [-79, 67.4], turn: 90, w: 3, d: 2 }, bench(atrium(-7, -86), ALONG), fir([-65.2, 73.4]),
    { kind: 'lightCurtain', at: atrium(-17.6, -82.6), turn: ALONG, w: 11, d: 7, y: 9.9, low: 4.3, count: 70 }, { kind: 'lightCurtain', at: atrium(-5, -85.1), turn: ALONG, w: 10, d: 3, y: 9.9, low: 3.6, count: 34 },
    gift(atrium(-15, -82.4), 6.3, 1.7, { turn: 30 }), gift(atrium(-20.6, -80.6), 5.8, 1.15, { turn: 75 }), gift(atrium(-6.4, -85.4), 5.6, 1.25, { turn: 50 }),
    gift(atrium(-18.6, -85.2), 8.2, 0.95, { isWire: true, turn: 15 }), gift(atrium(-11.4, -84.8), 8.5, 1.05, { isWire: true, turn: 60 }),
    // Floor 2.
    ...[-77.05, -88.25].map((b) => ({ kind: 'blueSquares', storey: 1, at: atrium(-11.5, b), turn: ALONG, w: 25 })),
    fir(atrium(-26.4, -80.4), 1, 3), fir([-0.4, 34], 1), bench([1.6, 40], 90, 1), bench([1.6, 52], 90, 1), { kind: 'bin', storey: 1, at: [1.6, 42.2] }, bench([-14, 69.4], 0, 1),
    { kind: 'greyChair', storey: 1, at: [28, 73.4] }, { kind: 'greyChair', storey: 1, at: [29.4, 73.4] }, { kind: 'poster', storey: 1, at: [24, 69.43], turn: 180, text: 'APOLLO KINO', colour: '#8a2a12' },
    { kind: 'steelLift', storey: 1, at: [-76.3, 66.9], turn: -90 }, { kind: 'bamboo', storey: 1, at: [-31.6, 78] }, { kind: 'bamboo', storey: 1, at: [-75, 70.2] },
  ],
  lamps: [
    ...lampsOf(0), ...lampsOf(1),
    // The narrow passages lie between two rows of the lamps that light the wide ones.
    ...[20, 26, 32, 37].map((v) => ({ ...LAMP, at: [4.3, v] })),
    ...[10, 16, 22, 28, 34, 40].map((u) => ({ ...LAMP, at: [u, 71.4], y: SECOND + LAMP.y })), ...[[7.4, 86], [11, 92], [14.8, 98]].map((at) => ({ ...LAMP, at, power: 4 })), ...[[-76, 44], [-64.6, 45], [-63.2, 37]].map((at) => ({ ...LAMP, at, y: SECOND + LAMP.y })),
    // The ceiling of floor 2 also lights the entrance hall.
    ...[3, 8, 13, 18, 23].map((v) => ({ at: [2.9, v], y: SECOND + 2, power: 16, reach: 11, colour: '#ffeeda' })),
    // The strings of lamps below the glass roof, and the lamps on its walls.
    ...[-21, -15, -9, -3].flatMap((a) => [-80.4, -84.9].map((b) => ({ at: atrium(a, b), y: 9.6, power: 20, reach: 13, colour: '#ffeeda' }))),
  ],
  guests: [
    { at: [1.5, 35.6], turn: 90, seat: 0.45, act: 'sit' }, { at: [1.9, 47.4], turn: -90, seat: 0.45, act: 'sit' }, { at: [1.1, 64.3], turn: 90, seat: 0.45, act: 'sit' },
    { at: [1.4, 24.7], turn: 180, act: 'idle' }, { at: [-1.6, 78], turn: 110, act: 'talk' }, { at: [-2.5, 78.3], turn: -70, act: 'talk' }, { at: [-7.2, 79.5], turn: 170, act: 'idle' },
    { at: [-17.6, 76.2], seat: 0.45, act: 'sit' }, { at: [-26.4, 76.6], turn: 180, seat: 0.45, act: 'sit' }, { at: atrium(-4.6, -76.2), turn: ALONG + 180, act: 'idle' }, { at: atrium(-2, -83), turn: ALONG, act: 'idle' },
    { at: [-66.4, 56], turn: 90, act: 'idle' }, { at: [-64.2, 74], turn: 40, act: 'talk' }, { at: [-63.5, 74.8], turn: -140, act: 'talk' }, { at: [7.2, 86.9], turn: 122, act: 'idle' }, { at: [-6.4, 8.6], turn: 90, act: 'idle' },
    { storey: 1, at: [1.4, 40.3], turn: 90, seat: 0.45, act: 'sit' }, { storey: 1, at: [-14.4, 69.2], seat: 0.45, act: 'sit' }, { storey: 1, at: [28, 73.36], seat: 0.45, act: 'sit' },
    { storey: 1, at: [33, 71.6], turn: 80, act: 'talk' }, { storey: 1, at: [33.9, 71.5], turn: -100, act: 'talk' }, { storey: 1, at: atrium(-14, -77.4), turn: ALONG, act: 'idle' }, { storey: 1, at: [-64.6, 46], turn: 100, act: 'idle' },
  ],
  staff: [{ at: [1.4, 26.7], turn: 180, act: 'idle' }, { at: atrium(-4.4, -78.1), turn: ALONG + 180, act: 'idle' }, { at: [-73.4, 66.4], turn: 180, act: 'idle' }],
  walkers: [
    ...[0, 17, 33, 52, 70, 91, 113].map((far) => ({ far, way: [[4.7, 3], [4.5, 20], [4, 34], [3.2, 56], [2.8, 71], [-0.4, 71.6], [-0.7, 60], [0, 33], [3.5, 30], [3.6, 5]] })),
    ...[0, 15, 34, 51, 66].map((far) => ({ far, way: [[1.5, 79.6], [-14, 78.4], [-32, 77.2], [-36, 75], [-33, 72], [-26, 73.6], [-8, 74.6], [-3.6, 74.6], [-3.2, 77.4], [1.4, 78.2]] })),
    ...[4, 21, 40, 58, 77].map((far) => ({ far, way: [[-38, 75.4], [-50, 74], [-62, 71.4], [-65.8, 68], [-65.4, 58], [-62, 53.4], [-50, 56.6], [-44, 61.2], [-36.6, 66], [-34.5, 70]] })),
    ...[0, 15].map((far) => ({ far, way: [[-64.6, 71.4], [-72, 72.4], [-78.4, 70.8], [-78.4, 69.2], [-72, 69.4], [-65, 69.6]] })),
    ...[6, 38].map((far) => ({ far, way: [[3.7, 79.6], [5.2, 82.6], [13.8, 96], [17.6, 103], [17.4, 111], [19, 111], [18.8, 103], [14.9, 96.4], [6.8, 83.8], [4.9, 80.6], [4.5, 79.6]] })),
    ...[0, 23, 47, 70].map((far) => ({ storey: 1, far, way: [[3.6, 31.4], [3.3, 55], [2.4, 70.6], [0, 71], [-0.8, 60], [0.2, 46], [0.9, 31.4]] })),
    ...[0, 26, 50].map((far) => ({ storey: 1, far, way: [[4, 72.2], [20, 72.6], [26, 72], [42.4, 73], [42.4, 71.2], [20, 70.4], [5, 70]] })),
    ...[9, 30, 55].map((far) => ({ storey: 1, far, way: [[1, 71.8], [-6, 71.2], [-20, 70.6], [-27, 73], [-33.4, 75.6], [-35.4, 73.4], [-33, 69], [-20, 67.6], [-5.4, 67.8], [0, 69.4]] })),
    ...[0, 18, 37, 59].map((far) => ({ storey: 1, far, way: [[3.2, -76], [3.2, -89], [-12, -89], [-25.6, -89], [-25.4, -76], [-12, -76]].map((p) => atrium(...p)) })),
  ],
}
