import { ceilingLamps } from './mall/lamps.js'
import { holesIn, ringOf } from './mall/storeys.js'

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
  shop([-17.8, 14.6], 'KFC', 'restaurant', RED, 0.4), pane([-14.5, 24.4], 'restaurant'),
  shop([-13.7, 29.3], 'IDEAAL KOSMEETIKA', 'beauty'), shop([-13.8, 42.5], 'GANT', 'clothes', WHITE, 0.36),
  // The passage goes on into the glass house behind.
  wall([-13.8, 62.6]), shop([-13.9, 66.4], 'THE BODY SHOP', 'beauty'), shop([-13.9, 76], 'EXPRESSIONS', 'beauty', VIOLET), pane([-14, 84.3], 'beauty'), wall([-14.9, 85.6]),
  { from: [-16.6, 86.4], isExit: true }, shop([-15.2, 93.2], 'RIMI', 'grocery', RED, 0.42), wall([0.8, 90.5]),
  shop([0.5, 89.9], 'NORMAN OPTIKA', 'optics', BLUE), shop([-0.65, 83], 'KLICK', 'phones', RED), shop([-1.45, 78], 'APOTHEKA', 'pharmacy', ORANGE), shop([-2.8, 70.1], 'APOTHEKA', 'pharmacy', ORANGE), pane([4.5, 68.7], 'pharmacy'),
  wall([15.5, 68.7]), { from: [15.04, 65.21], isStreet: true }, wall([14.32, 61.05]), wall([8.85, 60.85]), wall([8.85, 63.4]), wall([-8.7, 63.4]), wall([-8.7, 62.6]), wall([7.95, 62.6]), wall([7.95, 55.2]),
  shop([3.75, 55.2], 'VEIPLAND', 'gifts'), wall([-0.55, 55.2]), wall([-0.55, 51.6]),
  pane([-7.6, 51.5], 'empty'), shop([-7.5, 47.1], 'CITY GOLD', 'gifts', GOLD), shop([-7.5, 39.5], 'GOLDTIME', 'gifts', YELLOW),
  pane([-7.7, 32.7], 'gifts'), pane([-7.1, 30.8], 'gifts'), wall([-5.9, 29.6]), wall([-4.5, 29.2]),
  shop([0.8, 30.1], 'MOHITO', 'clothes', WHITE, 0.36), pane([16.7, 33.2], 'clothes'), shop([23.9, 34.5], 'MOHITO', 'clothes'), pane([31.4, 33.7], 'clothes'),
  wall([37.2, 33.2]), pane([38.5, 32.6], 'clothes'), shop([39.6, 30.8], 'HOUSE', 'clothes', WHITE, 0.36),
  wall([39.5, 20.6]), shop([38.3, 18.3], 'UK RINGLUSBUTIIK', 'clothes'), pane([32.2, 16.3], 'empty'),
  shop([23.5, 14.7], 'CHANGE', 'clothes', PINK), shop([16.2, 15], 'MANGO', 'clothes', WHITE, 0.36), pane([-3.7, 16.6], 'clothes'), pane([-6.1, 15.9], 'clothes'),
  wall([-7.1, 14.9]), shop([-7.6, 13.2], 'MANGO', 'clothes'), wall([-7.6, 5.1]), wall([1.9, 5.1]), wall([1.9, 0.5]),
]
const SECOND_SIDES = [
  wall([-2, 8.3]), wall([-9.4, 6.9]),
  pane([-16.4, 6.9], 'restaurant'), pane([-17.1, 8.3], 'restaurant'), pane([-17.7, 10.4], 'restaurant'), shop([-18, 13.5], 'DA VINCI', 'restaurant', YELLOW), pane([-18.45, 20.8], 'restaurant'),
  pane([-18.4, 27.5], 'books'), shop([-12.5, 28.2], 'RAHVA RAAMAT', 'books'),
  shop([-9.2, 33.9], 'BROWBAR', 'beauty'), shop([-1.3, 35.9], 'D PÄIKE', 'beauty', YELLOW, 0.36), shop([10.2, 39], 'DUGLAS', 'hair'), shop([15.3, 40.6], 'KOLLIDE', 'gifts', BLUE),
  shop([20.5, 41.6], 'CCC', 'bags', ORANGE, 0.4), shop([38.5, 34.7], 'NEW YORKER', 'clothes', RED, 0.4), shop([38.5, 18], 'NEW YORKER', 'clothes', RED),
  pane([30.5, 11.8], 'clothes'), pane([20.9, 13.2], 'empty'), pane([6.8, 15.2], 'empty'), wall([-0.5, 13.6]), wall([-1.8, 11.8]),
]
const glass = (from) => ({ from, isNight: true })
const FOURTH_SIDES = [
  wall([-0.5, 0.5]), wall([-6.7, 0.5]),
  glass([-6.7, 6.9]), glass([-16.4, 6.9]), glass([-17.1, 8.3]), glass([-17.7, 10.4]), glass([-18, 13.5]), glass([-18.45, 20.8]), wall([-18.4, 22.3]),
  shop([-17.8, 22.6], 'BABYBACK RIBS', 'restaurant', ORANGE), pane([-17.5, 33.4], 'restaurant'), pane([-12.3, 38.5], 'restaurant'),
  shop([-11.8, 41.9], 'YAKUZA', 'restaurant', RED, 0.36), shop([-10.2, 52], 'MONK', 'restaurant'), wall([-8.9, 61.7]),
  shop([-2.9, 61.3], 'APOLLO KINO', 'hall', ORANGE, 0.4), wall([-8, 26.4]), shop([-7.4, 25.9], 'GYM', 'empty', WHITE, 0.4), wall([1, 8.4]),
]

/** Both go up to the back of the house. The second one passes over floor 3. */
const TURN = -18.8
const [UP, LONG] = [{ storey: 0, at: [-12.7, 4.5], turn: TURN, run: 10.9 }, { storey: 1, at: [-10.57, 9.2], turn: TURN, run: 15, isOpenBelow: true, body: '#121316' }]
/** The opening in the floor above an escalator, from `d` metres after its foot to its upper end. */
function above({ at, run }, d) {
  const [s, c] = [Math.sin((TURN * Math.PI) / 180), Math.cos((TURN * Math.PI) / 180)]
  return [[d, -1.5], [run, -1.5], [run, 1.5], [d, 1.5]].map(([far, right]) => [at[0] + s * far + c * right, at[1] + c * far - s * right])
}

const HALL = {
  look: 'raw',
  top: FOURTH + HEIGHT,
  skylight: null,
  openings: [
    { storeys: [1], ring: [[4.5, 18], [4.5, 26.5], [20.5, 31], [31.5, 28.5], [32.5, 20.5], [27, 18]] },
    { storeys: [1], ring: above(UP, 3.6) },
    { storeys: [2], ring: above(LONG, 4) },
  ],
  storeys: [{ y: 0, sides: FIRST_SIDES }, { y: SECOND, sides: SECOND_SIDES }, { y: FOURTH, sides: FOURTH_SIDES }],
  escalators: [UP, LONG],
}

const LAMP = { y: 3.6, power: 5.2, reach: 9, colour: '#fff3e6' }
const lampsOf = (k) => ceilingLamps(ringOf(HALL.storeys[k].sides), holesIn(HALL, k + 1), HALL.storeys[k].y, LAMP)

const column = (at, storey = 0, options = {}) => ({ kind: 'roundColumn', storey, at, ...options })
const bench = (at, turn = 0, storey = 0, w = 2.2) => ({ kind: 'slatBench', at, turn, storey, w })
const bamboo = (at, storey = 0) => ({ kind: 'bamboo', at, storey })
const hearts = (at, storey, w, d, count, options) => ({ kind: 'heartDrop', storey, at, w, d, count, y: HEIGHT, ...options })

/** The glass front to Turu street, between the concrete frame and the bend. */
const TURU = [[427.8, 249.67], [434.45, 257.14]]
/** The wall of the glass house to the bus station. */
const STATION = [[493.93, 232.52], [497.76, 230.09]]
const door = (u, wall = TURU) => ({ wall, u, w: 2.1, h: 2.45, slides: true, colour: '#3a4450' })
const window = (u, w, wall = TURU) => ({ wall, u, w, h: 2.35, y: 0.1 })

export const TASKU = {
  name: 'tasku',
  house: 30237894,
  also: 30237695,
  /** Where the passage goes through the wall between the two houses. */
  crossing: [[-13.9, 63], [-8.6, 63]],
  /** The wall to Turu street, from the concrete frame to the corner with Soola street. */
  wall: [[439.18, 262.49], [482.02, 309.61]],
  plan: [
    [2.3, 0.5], [-15.4, 0.5], [-15.4, 3.5], [-18.2, 4.4], [-19.95, 7], [-19.95, 9.7], [-18.9, 13.8], [-18.9, 33.7], [-14.2, 38.4], [-14.3, 62.6], [-14.3, 84.5], [-16.7, 86.3], [-15.25, 93.4], [0.9, 91], [0.95, 89.8], [-0.2, 82.8], [-1, 77.8], [-2.3, 70.5], [4.5, 69.1], [15.6, 69], [15.04, 65.21], [14.32, 61.05], [8.85, 60.8], [8, 60.8], [8, 42], [20.9, 42], [39.95, 35.1], [39.95, 18], [31, 11.4], [2.3, 6.6],
  ],
  rise: 0.1,
  height: HEIGHT,
  hall: HALL,
  doors: [door(7), door(4.6), door(1.9, STATION)],
  windows: [window(3, 0.8), window(8.65, 0.9), window(3.65, 0.9, STATION)],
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
    bamboo([30.2, 24.9]), bamboo([29, 21.3]), bamboo([22.2, 31.8]), bamboo([-11, 33.6]),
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
    // Floor 2.
    ...[[3.9, 17.5], [2.4, 28.2], [-3.4, 15.3], [-7.4, 31.6], [-14.6, 26.4], [9, 31.6], [17.4, 35.2], [26.4, 35.2], [35.2, 26], [33.4, 19.2], [24.4, 14]].map((at) => column(at, 1)),
    bench([1.6, 22.3], 90, 1), bench([12, 32.8], 15, 1), bench([35, 22], 90, 1), bamboo([1.6, 25.2], 1), bamboo([1.6, 19.4], 1), bamboo([33.6, 35.2], 1),
    { kind: 'kiosk', storey: 1, at: [-6, 22.4], turn: 90, w: 3.4, d: 2.6, text: 'TARTU', colour: '#d9d6cf' },
    { kind: 'steelLift', storey: 1, at: [-7.4, 7.25], turn: 180 - 10.7 },
    hearts([18.5, 24], 1, 24, 9, 34, { drop: 2.6 }), hearts([-3, 30], 1, 8, 4, 8, { drop: 0.9 }), hearts([28, 36], 1, 12, 3, 9, { drop: 0.9 }),
    // Floor 4.
    ...[[-3.6, 11.4], [-7.6, 19.6], [-13.6, 32.6], [-6.9, 38.2], [-5.7, 46], [-4.6, 54]].map((at) => column(at, 2)),
    { kind: 'steelLift', storey: 2, at: [-3.6, 0.5], turn: 180 },
    bench([-3.6, 14.6], 116, 2), bench([-7.9, 33.2], 98, 2), bench([-5.6, 50], 98, 2), bamboo([-3.8, 8.6], 2), bamboo([-14.8, 9.6], 2), bamboo([-8.4, 29.4], 2), bamboo([-4, 59.6], 2),
    hearts([-10, 30], 2, 5, 6, 8, { drop: 0.8 }), hearts([-7.6, 48], 2, 3.4, 16, 12, { drop: 0.8 }), hearts([-5.5, 12], 2, 5, 9, 9, { drop: 0.8 }),
  ],
  lamps: [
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
    { storey: 1, at: [1.4, 22.3], turn: 90, seat: 0.45, act: 'sit' }, { storey: 1, at: [12, 32.6], turn: 15, seat: 0.45, act: 'sit' }, { storey: 1, at: [35.2, 22.4], turn: -90, seat: 0.45, act: 'sit' },
    { storey: 1, at: [18.5, 32.6], turn: 90, act: 'talk' }, { storey: 1, at: [19.4, 32.6], turn: -90, act: 'talk' }, { storey: 1, at: [-7.8, 23], turn: -90, act: 'drink' },
    { storey: 2, at: [-8.1, 33.2], turn: 98, seat: 0.45, act: 'sit' }, { storey: 2, at: [-5.8, 50], turn: 98, seat: 0.45, act: 'sit' }, { storey: 2, at: [-11, 28.4], turn: 60, act: 'talk' }, { storey: 2, at: [-10.2, 28.9], turn: -120, act: 'talk' }, { storey: 2, at: [-8, 41.6], turn: 98, act: 'idle' },
  ],
  staff: [{ at: [-7.6, 80.4], turn: 90, act: 'idle' }, { at: [-10.7, 18.4], act: 'idle' }, { storey: 1, at: [-6, 22.4], turn: 90, act: 'idle' }],
  walkers: [
    ...[0, 14, 31, 47, 63, 82, 98].map((far) => ({ far, way: [[-9.4, 2.2], [-9.2, 14.8], [-7, 18.8], [4, 17.6], [28, 17.6], [36.6, 23], [36.6, 27], [31, 31.6], [21.5, 28.4], [11, 27], [8.2, 29.2], [0, 28.7], [-5, 28.1], [-9, 22], [-8.6, 15.2], [-8.8, 4.2]] })),
    ...[3, 22, 44, 66, 80].map((far) => ({ far, way: [[-12.6, 26.6], [-12.7, 28.8], [-12.6, 60.8], [-9.6, 60.8], [-9.5, 31], [-6.5, 27.8], [3.6, 27.9], [3.6, 26.4], [-6.6, 26.4]] })),
    ...[0, 13, 29, 41, 58].map((far) => ({ far, way: [[13.2, 65], [6, 66], [-4, 66], [-4.8, 71], [-3.6, 78], [-2.4, 88.4], [-12.4, 89.6], [-11.8, 80], [-12.2, 65.2], [-4, 65.2], [12.8, 64]] })),
    ...[5].map((far) => ({ far, way: [[-9.6, 56.6], [5.8, 56.6], [5.8, 60.6], [-9.6, 60.6]] })),
    ...[0, 19, 41, 62, 85, 104].map((far) => ({ storey: 1, far, way: [[-9, 18.6], [-3.2, 17.4], [4.4, 16.6], [22, 16.6], [31, 14], [36.8, 19.6], [36.8, 32.4], [28, 33.2], [20.6, 37.6], [6.2, 34.4], [-5, 31], [-9.6, 27], [-9.4, 22]] })),
    ...[4, 27].map((far) => ({ storey: 1, far, way: [[-4, 12.6], [-7.4, 9.4], [-8.4, 11], [-10.2, 18.8], [-11.6, 25.6], [-8.4, 27], [-7.8, 17.6]] })),
    ...[0, 21, 48, 74].map((far) => ({ storey: 2, far, way: [[-11.6, 26.6], [-12.4, 31], [-10.9, 37], [-9.4, 47], [-8, 60], [-6.2, 58.2], [-8.3, 41], [-10.4, 27.4]] })),
    ...[6].map((far) => ({ storey: 2, far, way: [[-9.6, 22], [-5.6, 14], [-4.4, 4], [-5.8, 4], [-5.8, 8.4], [-9.2, 17]] })),
  ],
}
