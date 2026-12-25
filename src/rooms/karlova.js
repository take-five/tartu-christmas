/**
 * The cafe of the coffee roastery Karlova Kohv, Raekoja plats 1. The door and the windows are those of data/fronts/30231245.json.
 * The pink wall, the arches, the counter and the things on it, the shelf in the recess, the kinds of furniture and lamps and the words
 * are from photos of 2024-04-26: https://media.voog.com/0000/0053/5353/photos/kohvik-raekoja-plats.jpg and https://tartu.postimees.ee/8008244.
 * No source shows the plan, so the sizes, the second room and the places of its tables are a guess.
 */
const COUNTER = 5.1
const TOP = 1
const TILL = 3.45
const WALL = 3.7
const SPOT = { power: 10.5, shade: 'spot', colour: '#ffdcb4' }
const DISC = { power: 7.5, y: 1.95, shade: 'disc', colour: '#ffd9ac' }
/** The photo shows prices. Prices change, so the page has the words only. */
const MENU = [
  ['KURKUMI JOOK', 'MATCHA', 'TEE', 'KAKAO', 'KAKOHV', 'PÄEVAKOHV'],
  ['ESPRESSO', 'CAPPUCCINO', 'CAFFE LATTE', 'MUST KOHV', 'FLAT WHITE', 'KALITA', 'AEROPRESS'],
  ['KOHVIOAD', 'ETIOOPIA', 'COLUMBIA', 'PERUU', 'KOFEIINIVABA'],
]

/** Parts of a wall that goes into the house, from v to v. The first number of `arch` is the height where it starts. */
const pier = (u, thick, from, to) => ({ kind: 'pier', at: [u, (from + to) / 2], turn: 90, w: to - from, thick, h: WALL })
const archway = (u, thick, from, to, [spring, rise]) => ({ ...pier(u, thick, from, to), kind: 'archway', spring, rise })
const low = (u, v) => ({ kind: 'oakStool', at: [u, v], low: true })
const SEAT = { seat: 0.47, table: 0.74 }
const SIT = { ...SEAT, act: 'sit' }

export const KARLOVA = {
  name: 'karlova',
  house: 30231245,
  isDescribed: true,
  isBaked: true,
  isSunk: true,
  wall: [[-15.05, 28.76], [-39.56, 42.56]],
  plan: [[0.5, 0.5], [12.4, 0.5], [12.4, 7.4], [0.5, 7.4]],
  rise: 0.48,
  height: WALL,
  doors: [{ u: 4.95, w: 1.1, h: 3.1, transom: 2.6, solid: true, colour: '#5e1f1a' }],
  windows: [1.7, 7.65, 9.8].map((u) => ({ u, y: 0.89, w: 0.9, h: 2.5, panes: 'low' })),
  colours: { floor: '#7a5136', wall: '#e9e3d8', back: '#cf9799', ceiling: '#cfc8bc', frame: '#e6e0d5', bars: '#7a221c' },
  flooring: 'boards',
  walls: 'plaster',
  furniture: [
    pier(0.7, 0.4, 0.5, 2), archway(0.7, 0.4, 2, 4.3, [1.95, 0.65]), pier(0.7, 0.4, 4.3, 7.4),
    pier(6, 0.6, 0.5, 1.9), archway(6, 0.6, 1.9, 4, [2.2, 0.7]), pier(6, 0.6, 4, 5.65), archway(6, 0.6, 5.65, 6.9, [2.1, 0.35]), pier(6, 0.6, 6.9, 7.4),
    { kind: 'panelCeiling', at: [3.3, 4.3], w: 4, long: 5.6, y: 3.2, seams: [-2, -0.3] },
    { kind: 'panelCeiling', at: [9.35, 4.3], w: 5.3, long: 5.6, y: 3.2, seams: [-0.3] },
    { kind: 'rail', at: [3.3, 5.45], w: 3.4, y: 3.05, top: 3.2 },
    { kind: 'rail', at: [2.4, 3.1], turn: 90, w: 2.6, y: 3.05, top: 3.2 },
    { kind: 'planks', at: [3.05, COUNTER], w: 4.3, h: TOP },
    { kind: 'oakBox', at: [1.4, COUNTER], w: 1, y: TOP },
    { kind: 'hopper', at: [2.08, COUNTER - 0.05], y: TOP },
    { kind: 'lemonades', at: [2.12, COUNTER - 0.26], y: TOP },
    { kind: 'mirrors', at: [2.75, COUNTER + 0.05], y: TOP },
    { kind: 'reader', at: [TILL, COUNTER], y: TOP },
    { kind: 'giftBox', at: [3.98, COUNTER - 0.1], y: TOP },
    { kind: 'glassCase', at: [4.68, COUNTER], y: TOP },
    { kind: 'cupboard', at: [4.35, 7.4], w: 2.5 },
    { kind: 'tallGrinder', at: [4.9, 7.12], y: 0.9 },
    { kind: 'innerDoor', at: [2, 7.4] },
    { kind: 'letterMenu', at: [3.05, 7.4], w: 2.9, y: 2.88, columns: MENU },
    { kind: 'coffeeShelf', at: [0.5, 3.15], turn: -90, w: 2.28 },
    { kind: 'oakBench', at: [0.86, 3.15], turn: -90, w: 2.2 },
    { kind: 'oakTable', at: [1.73, 2.75], twig: true }, low(2.38, 2.75),
    { kind: 'oakStool', at: [2.05, 4.45] },
    { kind: 'radiator', at: [1.7, 0.5], turn: 180, w: 0.9, h: 0.5 }, { kind: 'radiator', at: [7.65, 0.5], turn: 180, w: 0.9, h: 0.5 }, { kind: 'radiator', at: [9.8, 0.5], turn: 180, w: 0.9, h: 0.5 },
    { kind: 'oakTable', at: [7.75, 1.7], twig: true }, low(7.1, 1.7), low(8.4, 1.7),
    { kind: 'oakTable', at: [10.1, 1.7], twig: true }, low(9.45, 1.7), low(10.75, 1.7),
    { kind: 'oakBench', at: [10.3, 7.4], w: 3.2 },
    { kind: 'oakTable', at: [9.5, 6.55], twig: true }, low(9.5, 5.9),
    { kind: 'oakTable', at: [11.1, 6.55], twig: true }, low(11.1, 5.9),
    { kind: 'innerDoor', at: [7.5, 7.4], glass: true },
    { kind: 'hooks', at: [12.4, 4.8], turn: 90, w: 1.3, coats: ['#3b414d', null, '#7a6a52', '#2f4468', null] },
    { kind: 'tree', at: [11.8, 1.3], h: 1.7 },
    ...[1.7, 7.65, 9.8].map((u) => ({ kind: 'garland', at: [u, 0.52], turn: 180, w: 1.2, y: 3.46 })),
    { kind: 'garland', at: [6.32, 2.95], turn: -90, w: 2.2, y: 3.02 }, { kind: 'garland', at: [5.68, 2.95], turn: 90, w: 2.2, y: 3.02 },
  ],
  lamps: [
    { at: [2.2, 5.45], y: 2.87, ...SPOT }, { at: [3.4, 5.45], y: 2.87, ...SPOT }, { at: [4.6, 5.45], y: 2.87, ...SPOT },
    { at: [2.4, 2.1], y: 2.87, ...SPOT }, { at: [2.4, 4], y: 2.87, ...SPOT },
    { at: [6.78, 1.35], turn: -90, ...DISC }, { at: [9.5, 6.92], ...DISC }, { at: [11.92, 3], turn: 90, ...DISC },
  ],
  guests: [
    { at: [1.08, 2.75], turn: -90, ...SIT, isWarm: true, meal: ['clayCup'] },
    { at: [7.1, 1.7], turn: -90, ...SIT, isWarm: true, meal: ['clayCup'] }, { at: [8.4, 1.7], turn: 90, ...SIT, isWarm: true, meal: ['clayCup', 'cake'] },
    { at: [9.5, 7.2], turn: 0, ...SIT, isWarm: true, meal: ['clayCup'] }, { at: [11.1, 5.9], turn: 180, ...SIT, meal: ['clayCup'] },
  ],
  staff: [
    { at: [TILL, 5.85], turn: 0, act: 'serve', who: 'w10' },
    { at: [2.6, 6], turn: 10, act: 'serve', who: 'm6' },
    { at: [4.9, 6.2], turn: -20, act: 'idle', who: 'w11' },
  ],
  visits: {
    meal: ['clayCup'],
    order: { at: [TILL, 4.35], turn: 180 },
    seats: [{ at: [2.38, 2.75], turn: 90, ...SEAT }, { at: [9.45, 1.7], turn: -90, ...SEAT }, { at: [10.75, 1.7], turn: 90, ...SEAT }, { at: [9.5, 5.9], turn: 180, ...SEAT }],
  },
}
