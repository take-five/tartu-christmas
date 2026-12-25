import { ceilingLamps } from './mall/lamps.js'
import { holesAbove, outlinesOf, ringOf } from './mall/storeys.js'

/**
 * Shopping centre Tasku. The names, the shapes of the shops and the places of the escalators and lifts are from the map of the
 * house, https://tasku.ee/majaplaan/. The columns, the floor, the ceiling, the railings and the seats in the hall are from the photo
 * at https://visitestonia.com/en/tasku-centre, and the fir is from the Instagram page of the mall. All were seen on 2026-12-25.
 * GUESSES.md has what they do not show.
 *
 * Floors 1, 2 and 4 are open to the public. The house has offices or nothing on the others.
 */
const [HEIGHT, SECOND, FOURTH] = [3.9, 4.9, 13.4]
const [RED, WHITE, YELLOW, ORANGE, GOLD, PINK, BLUE, VIOLET] = ['#e02a24', '#f2f1ec', '#f2d24a', '#f07a1c', '#d9b04a', '#e0528a', '#3f8fd8', '#9a5fd0']

const shop = (from, name, kind, sign = WHITE, height) => ({ from, name, kind, sign, ...(height && { height }) })
/** The part of a front that has no name on it. */
const pane = (from, kind) => ({ from, kind })
const wall = (from) => ({ from })

/** Each side starts at `from` and ends where the next one starts. They go round clockwise, as seen from above. */
const FIRST_SIDES = [
  { from: [-7.6, 0.5], isStreet: true },
  shop([-15, 0.5], 'GARDEST', 'flowers'), pane([-15, 4], 'flowers'), pane([-16.5, 4.2], 'flowers'), pane([-17.9, 4.9], 'flowers'),
  wall([-19.2, 6.5]), pane([-19.6, 8.1], 'clothes'), shop([-19.4, 9.4], 'GIVEN', 'clothes'), wall([-18, 13.9]),
  shop([-17.8, 14.6], 'KFC', 'fast', RED, 0.4), pane([-14.5, 24.4], 'fast'),
  shop([-13.7, 29.3], 'IDEAAL KOSMEETIKA', 'beauty'), shop([-13.8, 42.5], 'GANT', 'clothes', WHITE, 0.36),
  // The passage goes on into the glass house behind.
  wall([-13.8, 62.6]), shop([-13.9, 66.4], 'THE BODY SHOP', 'beauty'), shop([-13.9, 76], 'EXPRESSIONS', 'beauty', VIOLET), pane([-14, 84.3], 'beauty'), wall([-14.9, 85.6]),
  // Through the next wall into the part below the Plasku tower, to the left as far as the doors at the tower, and then to the hotel.
  shop([-17.1, 86.25], 'URR & NURR', 'gifts'), pane([-20.8, 87.2], 'gifts'), pane([-22.5, 86.7], 'gifts'), pane([-24.1, 85], 'gifts'), wall([-25.6, 83.2]),
  { from: [-26.7, 82.85], isStreet: true }, wall([-30.7, 82.85]),
  pane([-31.1, 84.6], 'optics'), pane([-30, 85.4], 'optics'), pane([-28.3, 87.5], 'optics'), shop([-26.9, 89.5], 'EAGLE VISION', 'optics', WHITE, 0.2), wall([-25.4, 93.7]),
  shop([-25.4, 94.3], 'SOKISAHTEL', 'clothes', RED), wall([-26.3, 101.1]), wall([-30, 101.4]), wall([-29.7, 105.1]),
  shop([-25.9, 104.8], 'NIKE', 'clothes', YELLOW, 0.42), shop([-25, 114.1], 'LINDEX', 'clothes', RED, 0.42), wall([-24.2, 120.7]), wall([-23.4, 127.4]),
  shop([-22.3, 131.5], 'ERGO', 'hall', ORANGE, 0.36), shop([-20.9, 135.9], 'KUNST & HOBI', 'books', WHITE, 0.3),
  { from: [-15.5, 152.9], isStreet: true },
  // The stairs and the lift to the gallery stand right behind the doors.
  wall([-10.9, 151.25]), wall([-11.36, 149.55]), wall([-5.2, 148.6]), wall([5, 148.45]), wall([5, 145.35]),
  shop([-12.49, 145.35], 'HEMTEX', 'gifts', WHITE, 0.36), shop([-16.3, 131.2], 'HEMTEX', 'gifts', WHITE, 0.36), shop([-18.05, 120], 'EXPERIENSO', 'grocery', WHITE, 0.3), shop([-18.8, 113.9], 'BRAIN GAMES', 'toys', YELLOW, 0.36), pane([-20.3, 103.3], 'toys'), wall([-18.8, 100]), wall([-15.9, 99.4]),
  shop([-16.25, 93.4], 'RIMI', 'grocery', RED, 0.42), wall([0.8, 90.5]),
  shop([0.5, 89.9], 'NORMAN OPTIKA', 'optics', BLUE), shop([-0.65, 83], 'KLICK', 'phones', RED), shop([-1.45, 78], 'APOTHEKA', 'pharmacy', ORANGE), shop([-2.8, 70.1], 'APOTHEKA', 'pharmacy', ORANGE), pane([4.5, 68.7], 'pharmacy'),
  wall([15.5, 68.7]), { from: [15.04, 65.21], isStreet: true }, wall([14.32, 61.05]), wall([8.85, 60.85]), wall([8.85, 63.4]), wall([-8.7, 63.4]), wall([-8.7, 62.6]), wall([7.95, 62.6]), wall([7.95, 55.2]),
  shop([3.75, 55.2], 'VEIPLAND', 'goods'), wall([-0.55, 55.2]), wall([-0.55, 51.6]),
  pane([-7.6, 51.5], 'empty'), shop([-7.5, 47.1], 'CITY GOLD', 'jewellery', GOLD), shop([-7.5, 39.5], 'GOLDTIME', 'jewellery', YELLOW),
  pane([-7.7, 32.7], 'jewellery'), pane([-7.1, 30.8], 'jewellery'), wall([-5.9, 29.6]), wall([-4.5, 29.2]),
  shop([0.8, 30.1], 'MOHITO', 'clothes', WHITE, 0.36), pane([16.7, 33.2], 'clothes'), shop([23.9, 34.5], 'MOHITO', 'clothes'), pane([31.4, 33.7], 'clothes'),
  wall([37.2, 33.2]), pane([38.5, 32.6], 'clothes'), shop([39.6, 30.8], 'HOUSE', 'clothes', WHITE, 0.36),
  // The way to Soola street goes through this shop.
  wall([39.6, 27.6]), wall([48.5, 27.6]), wall([48.5, 19.6]), wall([63.05, 19.6]), { from: [63.05, 17], isStreet: true }, wall([63.05, 11]), wall([41.2, 11]), wall([41.2, 19.3]),
  wall([39.5, 19.3]), shop([38.3, 18.3], 'UK RINGLUSBUTIIK', 'clothes'), pane([32.2, 16.3], 'empty'),
  shop([23.5, 14.7], 'CHANGE', 'clothes', PINK), shop([16.2, 15], 'MANGO', 'clothes', WHITE, 0.36), pane([-3.7, 16.6], 'clothes'), pane([-6.1, 15.9], 'clothes'),
  wall([-7.1, 14.9]), shop([-7.6, 13.2], 'MANGO', 'clothes'), wall([-7.6, 5.1]), wall([1.9, 5.1]), wall([1.9, 0.5]),
]
/** The pub is the part of floor 2 from here to the right. */
const PUB = 50.6
const red = (from) => ({ from, tone: 'red' })
const SECOND_SIDES = [
  wall([-2, 8.3]), wall([-9.4, 6.9]),
  pane([-16.4, 6.9], 'restaurant'), pane([-17.1, 8.3], 'restaurant'), pane([-17.7, 10.4], 'restaurant'), shop([-18, 13.5], 'DA VINCI', 'restaurant', YELLOW), pane([-18.45, 20.8], 'restaurant'),
  pane([-18.4, 27.5], 'books'), shop([-12.5, 28.2], 'RAHVA RAAMAT', 'books'),
  shop([-9.2, 33.9], 'BROWBAR', 'beauty'), shop([-1.3, 35.9], 'D PÄIKE', 'beauty', YELLOW, 0.36), shop([10.2, 39], 'DUGLAS', 'hair'), shop([15.3, 40.6], 'KOLLIDE', 'gifts', BLUE),
  shop([20.5, 41.6], 'CCC', 'bags', ORANGE, 0.4),
  // The way to the pub goes through this shop. The pub starts at the railing of logs.
  wall([31.7, 37.3]), wall([31.7, 47.4]), red([51.9, 47.4]), red([51.9, 51.6]), red([63.1, 51.6]), red([63.1, 47.4]), red([63.1, 36.8]), wall([PUB, 36.8]), wall([36, 36.8]), pane([35.44, 35.87], 'bags'),
  shop([38.5, 34.7], 'NEW YORKER', 'clothes', RED, 0.4), shop([38.5, 18], 'NEW YORKER', 'clothes', RED),
  pane([30.5, 11.8], 'clothes'), pane([20.9, 13.2], 'empty'), pane([6.8, 15.2], 'empty'), wall([-0.5, 13.6]), wall([-1.8, 11.8]),
]
/** The upper end of the stairs to the gallery, with the way to the car park. No passage leads from here to the shops of floor 2. */
const LANDING = [wall([9.2, 145.3]), wall([-3.4, 145.3]), wall([-3.4, 148.6]), wall([3.6, 148.6]), { from: [3.6, 158.47], isStreet: true }, wall([6.92, 160.26]), wall([9.2, 159.9])]
const glass = (from) => ({ from, isStreet: true })
const screen = (from) => ({ from, isNight: true })
const FOURTH_SIDES = [
  // This part of the hall lies at the high glass front to Riia street. The screen on its corner covers the dark parts.
  wall([-0.5, 0.5]), glass([-7, 0.5]), screen([-17.05, 0.5]), screen([-18.59, 0.86]), screen([-20.22, 1.83]), screen([-21.18, 2.78]), screen([-22.18, 4.21]),
  glass([-23.16, 6.48]), glass([-23.86, 9.42]), glass([-24.2, 13]), shop([-24.65, 20.5], 'BABYBACK RIBS', 'restaurant', ORANGE),
  pane([-17.8, 22.6], 'restaurant'), pane([-17.5, 33.4], 'restaurant'), pane([-12.3, 38.5], 'restaurant'),
  shop([-11.8, 41.9], 'YAKUZA', 'sushi', RED, 0.36), shop([-10.2, 52], 'MONK', 'restaurant'), wall([-8.9, 61.7]),
  shop([-2.9, 61.3], 'APOLLO KINO', 'hall', ORANGE, 0.4), wall([-8, 26.4]), shop([-7.4, 25.9], 'GYM', 'empty', WHITE, 0.4), wall([1, 8.4]),
]

/** Both go up to the back of the house. The second one passes over floor 3. */
const TURN = -18.8
const [UP, LONG] = [{ storey: 0, at: [-12.7, 4.5], turn: TURN, run: 10.9 }, { storey: 1, at: [-10.57, 9.2], turn: TURN, run: 15, isOpenBelow: true, body: '#121316' }]
/** The stairs from the main hall, and those to the gallery. */
const STAIRS = [{ storey: 0, at: [27.1, 19.3], turn: 12.8, run: 10, isStairs: true, isOpenBelow: true }, { storey: 0, at: [-5, 146.9], turn: 90, run: 10, isStairs: true }]
/** The opening in the floor above an escalator, from `d` metres after its foot to its upper end. */
function above({ at, run }, d) {
  const [s, c] = [Math.sin((TURN * Math.PI) / 180), Math.cos((TURN * Math.PI) / 180)]
  return [[d, -1.5], [run, -1.5], [run, 1.5], [d, 1.5]].map(([far, right]) => [at[0] + s * far + c * right, at[1] + c * far - s * right])
}

const HALL = {
  look: 'raw',
  top: FOURTH + HEIGHT,
  cell: [1.6, 1.3, 1.6],
  skylight: null,
  openings: [
    { storeys: [1], ring: [[4.5, 18], [4.5, 26.5], [20.5, 31], [31.5, 28.5], [32.5, 20.5], [27, 18]] },
    { storeys: [1], ring: above(UP, 3.6) },
    { storeys: [2], ring: above(LONG, 4) },
    { storeys: [1], ring: [[-2.9, 145.5], [-2.9, 148.3], [5, 148.3], [5, 145.5]] },
  ],
  storeys: [{ y: 0, sides: FIRST_SIDES }, { y: SECOND, sides: SECOND_SIDES, annexes: [LANDING] }, { y: FOURTH, sides: FOURTH_SIDES }],
  escalators: [UP, LONG, ...STAIRS],
}

const LAMP = { y: 3.6, power: 5.2, reach: 9, colour: '#fff3e6' }
/** The pub has a dark ceiling and lamps of its own. */
const PUB_RING = [[PUB, 36.8], [63.1, 36.8], [63.1, 51.6], [PUB, 51.6]]
const lampsOf = (k) => outlinesOf(HALL.storeys[k]).flatMap((sides) => ceilingLamps(ringOf(sides), [...holesAbove(HALL, k), ...(k === 1 ? [PUB_RING] : [])], HALL.storeys[k].y, LAMP))

const column = (at, storey = 0, options = {}) => ({ kind: 'roundColumn', storey, at, ...options })
const bench = (at, turn = 0, storey = 0, w = 2.2) => ({ kind: 'slatBench', at, turn, storey, w })
const bamboo = (at, storey = 0) => ({ kind: 'bamboo', at, storey })
const hearts = (at, storey, w, d, count, options) => ({ kind: 'heartDrop', storey, at, w, d, count, y: HEIGHT, ...options })

/** The glass front to Turu street, between the concrete frame and the bend. */
const TURU = [[427.8, 249.67], [434.45, 257.14]]
/** The wall of the glass house to the bus station. */
const STATION = [[493.93, 232.52], [497.76, 230.09]]
/** The small wall at the foot of the Plasku tower. */
const PLASKU = [[479.41, 184.25], [481.63, 186.8]]
/** The glass corner to Hotel Dorpat. */
const HOTEL = [[543.51, 150.97], [539.57, 141.6]]
/** The wall to Soola street. */
const SOOLA = [[482.02, 309.61], [517.43, 277.25]]
/** The wall of the house to the hotel, where the gallery starts on floor 2. */
const GALLERY = [[563.5, 159.65], [556.64, 157.24]]
const door = (u, wall = TURU) => ({ wall, u, w: 2.1, h: 2.45, slides: true, colour: '#3a4450' })
const window = (u, w, wall = TURU) => ({ wall, u, w, h: 2.35, y: 0.1 })

/** The windows of floor 4 in the glass front to Riia street, on both sides of the screen: a wall, and the middles and widths along it. */
const HIGH = [
  [TURU, [1.75, 5, 8.25], 3], [[[432.18, 235.52], [429.73, 238.2]], [1.815], 3.2], [[[437.49, 230.07], [432.18, 235.52]], [1.98, 5.62], 3.4], [[[429.73, 238.2], [427.98, 240.76]], [1.55], 2.6],
].flatMap(([wall, places, w]) => places.map((u) => ({ wall, u, w, h: 3.5, y: FOURTH + 0.12, panes: 'pair' })))

/** The places in the pub: round tables, booths at the wall, and a lamp above each. */
const PUB_TABLES = [{ at: [53.9, 42.3], meals: 3 }, { at: [60.4, 42], meals: 2 }, { at: [60.7, 46.7], meals: 0 }]
const PUB_BOOTHS = [{ at: [53.6, 36.83], meals: 2 }, { at: [56.8, 36.83], meals: 0 }, { at: [60, 36.83], meals: 1 }]
const PUB_LIGHTS = [...PUB_TABLES.map(({ at }) => at), ...PUB_BOOTHS.map(({ at: [u, v] }) => [u, v + 0.8]), [57.2, 45.6]]
/** Somebody at a round table, who looks at its middle. */
const atTable = ({ at: [u, v] }, turn, options) => ({ storey: 1, at: [u + 0.8 * Math.sin((turn * Math.PI) / 180), v + 0.8 * Math.cos((turn * Math.PI) / 180)], turn, seat: 0.46, act: 'sit', isWarm: true, ...options })

export const TASKU = {
  name: 'tasku',
  house: 30237894,
  also: [30237695, 1526348504, 240610636],
  /** Where the hall goes through the walls between the houses. */
  crossings: [[[-13.9, 63], [-8.6, 63]], [[-17.12, 86.25], [-15.61, 93.3]], [[-7.09, 148.8], [-7.61, 145.3]]],
  /** The wall to Turu street, from the concrete frame to the corner with Soola street. */
  wall: [[439.18, 262.49], [482.02, 309.61]],
  plan: [
    [2.3, 0.5], [-17.05, 0.5], [-18.59, 0.86], [-20.22, 1.83], [-21.18, 2.78], [-22.18, 4.21], [-23.16, 6.48], [-23.86, 9.42], [-24.2, 13], [-24.65, 20.5], [-18.9, 22.9], [-18.9, 33.7], [-14.2, 38.4], [-14.3, 62.6], [-14.3, 84.5], [-15.4, 85.7], [-17.1, 86.2],
    [-20.8, 87.15], [-22.5, 86.65], [-24.1, 84.95], [-25.6, 83.15], [-26.7, 82.85], [-30.7, 82.85], [-31.15, 84.6], [-30, 85.45], [-28.3, 87.55], [-26.95, 89.5], [-25.45, 93.7], [-25.45, 94.3], [-26.35, 101.05], [-30.1, 101.35], [-29.8, 105.15], [-25.95, 104.85], [-25.05, 114.1], [-24.25, 120.7], [-23.45, 127.4], [-22.35, 131.5], [-20.95, 135.9], [-15.5, 152.9], [-10.9, 151.25],
    [-11.35, 149.6], [-5.2, 148.7], [3.5, 148.7], [3.5, 158.41], [6.92, 160.26], [9.3, 159.95], [9.3, 145.2], [-12.45, 145.2], [-16.25, 131.2], [-18, 120], [-18.75, 113.9], [-20.25, 103.3], [-18.8, 100.05], [-15.8, 99.4], [-16.2, 93.4], [0.9, 91], [0.95, 89.8], [-0.2, 82.8], [-1, 77.8], [-2.3, 70.5], [4.5, 69.1], [15.6, 69], [15.04, 65.21], [14.32, 61.05], [8.85, 60.8], [8, 60.8], [8, 42], [20.9, 42], [31.6, 37.9], [31.6, 47.6], [51.8, 47.6], [51.8, 51.7], [63.2, 51.7], [63.2, 36.7], [39.95, 36.7], [39.95, 27.65], [48.55, 27.65], [48.55, 19.65], [63.05, 19.65], [63.05, 10.95], [41.15, 10.95], [41.15, 19.25], [39.95, 19.25], [39.95, 18], [31, 11.4], [2.3, 6.6],
  ],
  /** The gallery behind the last door keeps the snow out. */
  porch: 10,
  rise: 0.1,
  height: HEIGHT,
  hall: HALL,
  doors: [door(7), door(4.6), door(1.9, STATION), door(1.69, PLASKU), door(1.72, HOTEL), door(14.2, SOOLA), { ...door(2.87, GALLERY), y: SECOND }],
  windows: [window(3, 0.8), window(8.65, 0.9), window(3.65, 0.9, STATION), ...HIGH],
  colours: { floor: '#e2e0db', frame: '#5f7796' },
  furniture: [
    // Floor 1.
    { kind: 'mat', at: [-11.3, 2.1], w: 5.4, d: 2.2 },
    { kind: 'lockers', at: [-1, 0.5], turn: 180, w: 3.4, text: 'SMARTPOSTI' }, { kind: 'steelLift', at: [-5.1, 0.5], turn: 180 },
    { kind: 'machine', at: [-7.65, 6.4], turn: 90, text: 'PRINT', colour: '#2f6f8f' },
    { kind: 'infoDesk', at: [-10.7, 17.6], w: 2.8 },
    { kind: 'foodSeats', at: [0.9, 23.3] },
    ...[[-10.6, 20.4], [-10.2, 28.3], [5.4, 18.9], [5.4, 27.7]].map((at) => column(at)),
    ...[[13.2, 18.8], [20, 18.8], [13.2, 28.1], [20, 30], [31.7, 21.5], [30.8, 27.8]].map((at) => column(at, 0, { tall: true, h: SECOND + HEIGHT })),
    column([25.2, 24], 0, { tall: true, h: SECOND + HEIGHT, rings: [4.6, 6.8] }), { kind: 'roundBench', at: [25.2, 24] },
    column([34.8, 29.6]), column([34.8, 20.4]), column([13.2, 31.1]),
    { kind: 'heartTree', tall: true, at: [15.8, 24], h: 6.4, r: 1.75 }, { kind: 'greyChair', at: [13.1, 25.2], turn: 60 },
    bamboo([31.4, 24.9]), bamboo([22.2, 31.8]), bamboo([-11, 33.6]),
    ...[36.5, 44, 51.5, 59].map((v) => column([-8.4, v])), bench([-10.8, 40], 90), bench([-10.8, 48], 90), bamboo([-10.8, 44]), { kind: 'bin', at: [-10.8, 50.2] },
    { kind: 'lockers', at: [2.6, 62.6], w: 3.6, text: 'UUSKASUTUS', colour: '#2f6fb5', ink: '#f2f1ec' }, { kind: 'steelLift', at: [-5, 62.6] }, { kind: 'machine', at: [6.6, 62.6], text: 'CHARGENET', colour: '#2f8f5a' },
    hearts([-12, 36.5], 0, 3, 11, 8, { drop: 0.9 }), hearts([-10.8, 53], 0, 3, 15, 10, { drop: 0.9 }), hearts([-10.5, 3], 0, 4.4, 3, 6, { drop: 0.7 }),
    // The part in the glass house.
    { kind: 'mat', at: [13.4, 64.3], turn: 90, w: 3, d: 2 },
    { kind: 'machine', at: [-4.9, 63.4], turn: 180, text: 'BOFT', colour: '#b0306a' }, { kind: 'machine', at: [-0.9, 63.4], turn: 180, text: 'FOTO 24', colour: '#d8a21c' }, { kind: 'machine', at: [3, 63.4], turn: 180, text: 'SWEDBANK', colour: '#d8702a' }, { kind: 'machine', at: [4.4, 63.4], turn: 180, text: 'SEB', colour: '#3f8a3a' },
    { kind: 'machine', at: [-7.5, 69.8], text: 'MINIMELTS', colour: '#3f8fd8' },
    { kind: 'kiosk', at: [-7.6, 80.4], turn: 90, w: 3.4, d: 2.2, text: 'Q STORE', colour: '#2b3340' }, { kind: 'kiosk', at: [-7.6, 74.6], turn: 90, w: 3, d: 2.1, text: '', colour: '#8a5a38' },
    ...[[-10.6, 67.6], [-5.2, 86.4], [-10.8, 87], [9.6, 66.8]].map((at) => column(at)), bamboo([-7.6, 71.2]), bamboo([-7.6, 84.2]), bench([-7.6, 86.8]),
    hearts([-7.6, 77], 0, 9, 20, 22, { drop: 0.9 }), hearts([5, 66], 0, 14, 3, 10, { drop: 0.8 }),
    // The part below the Plasku tower.
    { kind: 'floorBand', at: [0, 0], points: [[-28.7, 83.2, 1], [-27.4, 85.4, 1.3], [-25.2, 88.2, 1.6], [-22.8, 90.8, 1.5], [-21.9, 94, 1.3], [-22.6, 98, 1.6], [-23.8, 102, 1.8], [-23.7, 106, 1.5], [-22.4, 110, 1.3], [-21.4, 114, 1.6], [-21.6, 118, 1.8], [-22.3, 122, 1.5], [-21.5, 126, 1.2], [-19.6, 130, 1.4], [-18.1, 134, 1.7], [-17.7, 138, 1.6], [-17, 142, 1.3], [-15.2, 146, 1.4], [-13.3, 150.6, 1.6]] },
    { kind: 'mat', at: [-28.7, 84.1], w: 3, d: 1.6 },
    { kind: 'copperWall', at: [-25.55, 106.4], turn: -84.5, w: 2.6 }, { kind: 'copperWall', at: [-25.05, 112.9], turn: -84.5, w: 1.2 },
    { kind: 'steelLift', at: [-29.88, 103.2], turn: -95 },
    { kind: 'totem', at: [-25.1, 93.95], turn: -90, colour: '#1f6fae' }, { kind: 'totem', at: [-22.75, 129.6], turn: -75, colour: '#1f8fc0' },
    { kind: 'machine', at: [-24, 122.6], turn: -83, text: 'SWEDBANK', colour: '#d8702a' }, { kind: 'machine', at: [-23.85, 123.9], turn: -83, text: 'SEB', colour: '#3f8a3a' },
    bench([-21.3, 116.6], 98), bench([-17.4, 137], 107), bamboo([-20.6, 119]), bamboo([-22.3, 96.6]), bamboo([-16.6, 139.8]), { kind: 'bin', at: [-21.6, 114.9] },
    hearts([-22, 91], 0, 7, 6, 10, { drop: 0.8 }), hearts([-22.6, 106], 0, 3.6, 20, 16, { drop: 0.8 }), hearts([-20, 126], 0, 3.6, 14, 10, { drop: 0.8 }), hearts([-15.2, 143], 0, 3, 12, 9, { drop: 0.8 }),
    // The shop on the way to Soola street.
    ...[[45, 20.8], [45, 22.6], [51.6, 16.6], [54.2, 16.6], [56.8, 16.6], [51.6, 13.4], [54.2, 13.4]].map((at, n) => ({ kind: 'clothesRail', at, n })),
    ...[41.4, 44, 46.6].map((u, n) => ({ kind: 'clothesRail', at: [u, 27.6], w: 2.4, isWall: true, n })), ...[21.4, 24, 26.2].map((v, n) => ({ kind: 'clothesRail', at: [48.5, v], turn: 90, w: n < 2 ? 2.4 : 1.6, isWall: true, n: n + 3 })),
    ...[50, 52.6, 55.2, 57.8, 60.4].map((u, n) => ({ kind: 'clothesRail', at: [u, 19.6], w: 2.4, isWall: true, n: n + 1 })), ...[45.2, 47.8, 50.4, 53, 55.6, 58.2, 60.8].map((u, n) => ({ kind: 'clothesRail', at: [u, 11], turn: 180, w: 2.4, isWall: true, n: n + 4 })), ...[13, 15.6].map((v, n) => ({ kind: 'clothesRail', at: [41.2, v], turn: -90, w: 2.4, isWall: true, n: n + 2 })),
    { kind: 'desk', at: [59.8, 17.4], text: 'HOUSE' }, column([48.4, 16.2]), { kind: 'mat', at: [61.9, 14.3], turn: 90, w: 2.6, d: 1.8 },
    { kind: 'mat', at: [-13.7, 151.2], turn: 19.7, w: 2.6, d: 1.2 },
    // Floor 2.
    ...[[3.9, 17.5], [2.4, 28.2], [-3.4, 15.3], [-7.4, 31.6], [-14.6, 26.4], [9, 31.6], [17.4, 35.2], [26.4, 35.2], [35.2, 26], [33.4, 19.2], [24.4, 14]].map((at) => column(at, 1)),
    bench([1.6, 22.3], 90, 1), bench([12, 32.8], 15, 1), bench([35, 22], 90, 1), bamboo([1.6, 25.2], 1), bamboo([1.6, 19.4], 1), bamboo([33.6, 35.2], 1),
    { kind: 'kiosk', storey: 1, at: [-6, 22.4], turn: 90, w: 3.4, d: 2.6, text: 'TARTU', colour: '#d9d6cf' },
    { kind: 'steelLift', storey: 1, at: [-7.4, 7.25], turn: 180 - 10.7 },
    hearts([16, 24], 1, 20, 9, 30, { drop: 2.6 }), hearts([-3, 30], 1, 8, 4, 8, { drop: 0.9 }), hearts([28, 36], 1, 12, 3, 9, { drop: 0.9 }),
    // The shop on the way to the pub, and the front of the pub.
    ...[34.4, 38.4, 42.4, 46.4].map((u, n) => ({ kind: 'shoeRack', storey: 1, at: [u, 47.4], w: 3.6, n })), ...[41, 46].map((u, n) => ({ kind: 'shoeRack', storey: 1, at: [u, 36.8], turn: 180, w: 3.6, n: n + 4 })),
    ...[[37.5, 42.6], [42.5, 42.6], [47.5, 42.6]].map((at, n) => ({ kind: 'shoeTable', storey: 1, at, w: 2.8, n })), { kind: 'desk', storey: 1, at: [50.1, 42.1], turn: 90, w: 2.2, text: 'CCC' },
    { kind: 'pubBar', storey: 1, at: [58.2, 51.6], w: 6.4, words: ['RÄNDURI', 'PUBI'] }, { kind: 'pergola', storey: 1, at: [53.2, 49.5], w: 2.4, d: 3.8 },
    { kind: 'barGoods', storey: 1, at: [58.2, 51.6], w: 6.4 },
    { kind: 'pubRoom', storey: 1, at: [56.85, 42.1], w: 12.5, d: 10.6, h: HEIGHT }, { kind: 'pubRoom', storey: 1, at: [57.5, 49.5], w: 11.2, d: 4.2, h: HEIGHT },
    { kind: 'pubPanel', storey: 1, at: [56.85, 36.8], turn: 180, w: 12.5 }, { kind: 'pubPanel', storey: 1, at: [63.1, 42.6], turn: 90, w: 11.6, cloths: [-3.4, 0.6, 3.6] },
    { kind: 'logGate', storey: 1, at: [PUB, 44.8], turn: 90, w: 2.8, text: 'Võru Ränduri pubi 75 km' }, { kind: 'logRail', storey: 1, at: [PUB, 42.1], turn: 90, w: 2.6 }, { kind: 'logRail', storey: 1, at: [PUB, 46.75], turn: 90, w: 1 },
    ...PUB_TABLES.map(({ at, meals }) => ({ kind: 'pubTable', storey: 1, at, meals })), ...PUB_BOOTHS.map(({ at, meals }) => ({ kind: 'leatherBooth', storey: 1, at, turn: 180, meals })),
    ...[56, 59.2, 60.1].map((u) => ({ kind: 'barStool', storey: 1, at: [u, 49.2] })), ...[[55.6, 42.1], [58.5, 47.9]].map((at) => ({ kind: 'logPost', storey: 1, at, h: HEIGHT - 0.04 })),
    ...PUB_LIGHTS.map((at) => ({ kind: 'amberLamp', storey: 1, at, y: 2.15, top: HEIGHT - 0.2 })),
    { kind: 'dracaena', storey: 1, at: [51.3, 37.4] }, { kind: 'dracaena', storey: 1, at: [55.1, 44.1] }, { kind: 'dracaena', storey: 1, at: [62.4, 50.9] }, { kind: 'silverTree', storey: 1, at: [62.1, 44.5] },
    // The landing of the stairs to the gallery.
    { kind: 'steelLift', at: [-9.6, 145.35], turn: 180 }, { kind: 'steelLift', storey: 1, at: [7.2, 145.3], turn: 180 }, { kind: 'closedDoor', storey: 1, at: [9.2, 151.6], turn: 90, text: 'PARKLA' },
    // Floor 4.
    ...[[-3.6, 11.4], [-7.6, 19.6], [-13.6, 32.6], [-6.9, 38.2], [-5.7, 46], [-4.6, 54]].map((at) => column(at, 2)),
    { kind: 'steelLift', storey: 2, at: [-3.6, 0.5], turn: 180 },
    bench([-3.6, 14.6], 116, 2), bench([-7.9, 33.2], 98, 2), bench([-5.6, 50], 98, 2), bamboo([-3.8, 8.6], 2), bamboo([-20.1, 10], 2), column([-19.6, 6.2], 2), column([-20.9, 13.4], 2), bench([-21.6, 16.6], 90, 2), bench([-12.4, 3], 0, 2), bamboo([-8.4, 29.4], 2), bamboo([-4, 59.6], 2),
    hearts([-10, 30], 2, 5, 6, 8, { drop: 0.8 }), hearts([-7.6, 48], 2, 3.4, 16, 12, { drop: 0.8 }), hearts([-5.5, 12], 2, 5, 9, 9, { drop: 0.8 }),
  ],
  lamps: [
    ...PUB_LIGHTS.map((at) => ({ at, y: SECOND + 2.1, power: 5, reach: 7.5, colour: '#ffc07c' })), { at: [58.2, 49.3], y: SECOND + 3, power: 5, reach: 6, colour: '#ffc07a' },
    ...lampsOf(0), ...lampsOf(1), ...lampsOf(2),
    // The shaft of the long escalator through floor 3.
    ...[[-13, 16], [-14.6, 21]].map((at) => ({ at, y: 11.6, power: 7, reach: 8, colour: '#fff3e6' })),
    // The ceiling of floor 2 also lights the main hall below it.
    ...[[8.5, 22.2], [14.5, 21], [14.5, 27.5], [20.5, 22], [20.5, 28], [27.5, 22], [27.5, 27.5]].map((at) => ({ at, y: SECOND + 1.9, power: 11, reach: 11, colour: '#fff3e6' })),
  ],
  guests: [
    { at: [-0.6, 21.9], turn: 90, seat: 0.45, act: 'sit' }, { at: [0.76, 21.9], turn: -90, seat: 0.45, act: 'sit' }, { at: [4.2, 21.9], turn: -90, seat: 0.45, act: 'sit' },
    { at: [-0.5, 24.98], turn: 0, seat: 0.45, act: 'sit' }, { at: [2.3, 24.98], turn: 0, seat: 0.45, act: 'sit' },
    { at: [25.2, 22.95], turn: 0, seat: 0.45, act: 'sit' }, { at: [26.2, 23.6], turn: -70, seat: 0.45, act: 'sit' }, { at: [24.2, 24.4], turn: 100, seat: 0.45, act: 'sit' },
    { at: [-11, 40], turn: 90, seat: 0.45, act: 'sit' }, { at: [-10.6, 48.3], turn: -90, seat: 0.45, act: 'sit' },
    { at: [18.8, 22], turn: 55, act: 'talk' }, { at: [17.9, 21.4], turn: -125, act: 'talk' }, { at: [-10.4, 16.5], turn: 180, act: 'idle' }, { at: [-15.2, 18.6], turn: 108, act: 'idle' }, { at: [2.4, 61.2], turn: 180, act: 'idle' }, { at: [-4.9, 64.8], turn: 0, act: 'idle' }, { at: [-8, 86.6], turn: 0, seat: 0.45, act: 'sit' }, { at: [-9.6, 80.4], turn: -90, act: 'talk' }, { at: [-12.2, 75], turn: -90, act: 'idle' },
    { at: [-21.5, 116.4], turn: 98, seat: 0.45, act: 'sit' }, { at: [-17.2, 137.2], turn: 107, seat: 0.45, act: 'sit' }, { at: [-23.4, 122.7], turn: 97, act: 'idle' }, { at: [-20.4, 107], turn: 80, act: 'talk' }, { at: [-21.2, 107.1], turn: -100, act: 'talk' }, { at: [-24.6, 98], turn: 95, act: 'idle' }, { at: [-15.6, 135.2], turn: -73, act: 'idle' },
    { storey: 1, at: [1.4, 22.3], turn: 90, seat: 0.45, act: 'sit' }, { storey: 1, at: [12, 32.6], turn: 15, seat: 0.45, act: 'sit' }, { storey: 1, at: [35.2, 22.4], turn: -90, seat: 0.45, act: 'sit' },
    { storey: 1, at: [18.5, 32.6], turn: 90, act: 'talk' }, { storey: 1, at: [19.4, 32.6], turn: -90, act: 'talk' }, { storey: 1, at: [-7.8, 23], turn: -90, act: 'drink' },
    atTable(PUB_TABLES[0], 0), atTable(PUB_TABLES[0], 90), atTable(PUB_TABLES[1], 180), atTable(PUB_TABLES[1], 0),
    ...[[52.83, 37.6, -90], [54.37, 37.6, 90], [59.23, 37.6, -90]].map(([u, v, turn]) => ({ storey: 1, at: [u, v], turn, seat: 0.46, act: 'sit', isWarm: true })), { storey: 1, at: [60.1, 49.1], turn: 180, seat: 0.75, act: 'sit', isWarm: true }, { storey: 1, at: [58.6, 49], turn: 200, act: 'drink', isWarm: true },
    { storey: 2, at: [-21.8, 16.4], turn: 90, seat: 0.45, act: 'sit' }, { storey: 2, at: [-15.2, 2], turn: 0, act: 'idle' }, { storey: 2, at: [-8.1, 33.2], turn: 98, seat: 0.45, act: 'sit' }, { storey: 2, at: [-5.8, 50], turn: 98, seat: 0.45, act: 'sit' }, { storey: 2, at: [-11, 28.4], turn: 60, act: 'talk' }, { storey: 2, at: [-10.2, 28.9], turn: -120, act: 'talk' }, { storey: 2, at: [-8, 41.6], turn: 98, act: 'idle' },
  ],
  staff: [{ at: [-7.6, 80.4], turn: 90, act: 'idle' }, { at: [-10.7, 18.4], act: 'idle' }, { storey: 1, at: [-6, 22.4], turn: 90, act: 'idle' }, { storey: 1, at: [57.4, 50.8], act: 'serve' }, { storey: 1, at: [58.9, 42.9], turn: -60, act: 'idle' }],
  walkers: [
    ...[0, 14, 31, 47, 63, 82, 98].map((far) => ({ far, way: [[-9.4, 2.2], [-9.2, 14.8], [-7, 18.8], [4, 17.6], [28, 17.6], [36.6, 23], [36.6, 27], [31, 31.6], [21.5, 28.4], [11, 27], [8.2, 29.2], [0, 28.7], [-5, 28.1], [-9, 22], [-8.6, 15.2], [-8.8, 4.2]] })),
    ...[3, 22, 44, 66, 80].map((far) => ({ far, way: [[-12.6, 26.6], [-12.7, 28.8], [-12.6, 60.8], [-9.6, 60.8], [-9.5, 31], [-6.5, 27.8], [3.6, 27.9], [3.6, 26.4], [-6.6, 26.4]] })),
    ...[0, 13, 29, 41, 58].map((far) => ({ far, way: [[13.2, 65], [6, 66], [-4, 66], [-4.8, 71], [-3.6, 78], [-2.4, 88.4], [-12.4, 89.6], [-11.8, 80], [-12.2, 65.2], [-4, 65.2], [12.8, 64]] })),
    ...[0, 11, 24, 37, 55, 71, 88, 104, 121, 139].map((far) => ({ far, way: [[-28, 84.6], [-24.8, 90], [-23.8, 96], [-23.9, 104], [-23.3, 114], [-22.9, 121], [-20.6, 131], [-17.2, 144], [-14.4, 150.4], [-12.6, 149.6], [-16.9, 133.6], [-19.4, 122], [-20.3, 113], [-21.4, 104], [-20.4, 98], [-18.6, 91.6], [-20.8, 88.6], [-25.2, 85.6]] })),
    ...[0, 26].map((far) => ({ far, way: [[36.4, 25.4], [42.6, 24.4], [43, 17.6], [46.4, 14.2], [57, 14.9], [60, 14.3], [57, 12.6], [46, 12.6], [42.6, 17], [42.2, 23.4], [36.4, 23.6]] })),
    ...[2, 20, 43].map((far) => ({ far, way: [[-10.4, 89.4], [-16, 91.2], [-21, 91.8], [-20.6, 88.6], [-16, 88.4], [-12.6, 86.4]] })),
    ...[5].map((far) => ({ far, way: [[-9.6, 56.6], [5.8, 56.6], [5.8, 60.6], [-9.6, 60.6]] })),
    ...[0, 19, 41, 62, 85, 104].map((far) => ({ storey: 1, far, way: [[-9, 18.6], [-3.2, 17.4], [4.4, 16.6], [22, 16.6], [31, 14], [36.8, 19.6], [36.8, 32.4], [28, 33.2], [20.6, 37.6], [6.2, 34.4], [-5, 31], [-9.6, 27], [-9.4, 22]] })),
    ...[4, 27].map((far) => ({ storey: 1, far, way: [[-4, 12.6], [-7.4, 9.4], [-8.4, 11], [-10.2, 18.8], [-11.6, 25.6], [-8.4, 27], [-7.8, 17.6]] })),
    ...[0, 21, 48, 74].map((far) => ({ storey: 2, far, way: [[-11.6, 26.6], [-12.4, 31], [-10.9, 37], [-9.4, 47], [-8, 60], [-6.2, 58.2], [-8.3, 41], [-10.4, 27.4]] })),
    ...[0, 19].map((far) => ({ storey: 2, far, way: [[-9.4, 5.6], [-14.6, 4.6], [-19.8, 4.4], [-21.4, 8.4], [-22.6, 15], [-22.6, 18.8], [-19.4, 19.6], [-18.9, 14], [-17.7, 7.6], [-14.2, 6.4]] })),
    ...[6].map((far) => ({ storey: 2, far, way: [[-9.6, 22], [-5.6, 14], [-4.4, 4], [-5.8, 4], [-5.8, 8.4], [-9.2, 17]] })),
  ],
}
