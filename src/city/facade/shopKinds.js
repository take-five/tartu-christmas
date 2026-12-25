import CELLS from './shopCells.json' with { type: 'json' }

/**
 * What stands behind a shop window of each kind: the displays at the glass, the furniture of the room or its `seats`, its far wall,
 * the colours of the light, the floor and the display board, and the words that a sign of this kind can have.
 */
const KINDS = {
  gifts: { fronts: ['gifts_a', 'gifts_b', 'gifts_c'], middle: 'gifts', back: 'gifts', light: '#ffd9a6', floor: '#7a5434', board: '#8a2a28', words: ['KINGITUSED'] },
  cafe: { fronts: ['cafe_a', 'cafe_b'], seats: 'cafe', back: 'cafe', light: '#ffcb8c', floor: '#6b4527', board: '#6d4a2e', words: ['KOHVIK'] },
  restaurant: { fronts: ['restaurant', 'cafe_b'], seats: 'restaurant', back: 'bar', light: '#ffc486', floor: '#54351f', board: '#4a3020', words: ['RESTORAN'] },
  pub: { fronts: ['restaurant', 'wine_b'], seats: 'cafe', back: 'pub', light: '#ffbd78', floor: '#4a2f1c', board: '#3d281b', words: ['PUBI'] },
  bar: { fronts: ['wine_b', 'restaurant'], middle: 'wine', back: 'bar', light: '#ffb873', floor: '#3f2a1c', board: '#33231a', words: ['BAAR'] },
  /** The real room of Cruffin has the guests. One closed door at the corner of the house always shows this picture. */
  cruffin: { fronts: ['cruffin', 'bakery_a'], back: 'cruffin', light: '#ffd3a0', floor: '#9a7048', board: '#a9794c', words: ['PAGAR'] },
  karlova: { fronts: ['cafe_b', 'cafe_a'], seats: 'cafe', back: 'karlova', light: '#ffdcb8', floor: '#8a6a4a', board: '#b98c5a', words: ['KOHVIK'] },
  bakery: { fronts: ['bakery_a', 'bakery_b'], middle: 'bakery', back: 'bakery', light: '#ffd49a', floor: '#8c7358', board: '#a9794c', words: ['PAGAR'] },
  clothes: { fronts: ['clothes_a', 'clothes_b'], middle: 'clothes', back: 'clothes', light: '#ffeeda', floor: '#a08866', board: '#8f8678', words: ['RIIDED'] },
  bags: { fronts: ['bags'], middle: 'clothes', back: 'clothes', light: '#ffeeda', floor: '#8f7a5e', board: '#8f8678', words: [] },
  books: { fronts: ['books_a', 'books_b'], middle: 'books', back: 'books', light: '#ffdcae', floor: '#6f4a2c', board: '#5a3d28', words: ['RAAMATUD'] },
  flowers: { fronts: ['flowers_a', 'flowers_b'], middle: 'flowers', back: 'flowers', light: '#fff0d8', floor: '#7a7a74', board: '#4d5a48', words: ['LILLED'] },
  pharmacy: { fronts: ['pharmacy'], middle: 'white', back: 'white', light: '#f4f8f4', floor: '#a9aaa4', board: '#c9ccc8', words: ['APTEEK'] },
  beauty: { fronts: ['beauty'], middle: 'beauty', back: 'beauty', light: '#fff0e6', floor: '#a9a298', board: '#d6c4b8', words: ['ILU'] },
  optics: { fronts: ['optics'], middle: 'white', back: 'white', light: '#f8f6ee', floor: '#a08866', board: '#c9c6be', words: ['OPTIKA'] },
  hair: { fronts: ['hair'], middle: 'hair', back: 'hair', light: '#fff0dc', floor: '#8c8478', board: '#4a4640', words: ['JUUKSUR'] },
  wine: { fronts: ['wine_a', 'wine_b'], middle: 'wine', back: 'wine', light: '#ffd9a6', floor: '#5a3c26', board: '#4a3020', words: ['VEIN'] },
  grocery: { fronts: ['grocery'], middle: 'grocery', back: 'grocery', light: '#fff6e6', floor: '#a4a49e', board: '#b9b4a8', words: ['TOIT'] },
  /** Rooms with no tenant. Nobody has put anything in them. */
  empty: { fronts: [], middle: null, back: null, light: '#ffe0b8', floor: '#6b645a', board: '#6b645a', words: [] },
  /** A hall with benches, for a bus station or the way into a large house. */
  hall: { fronts: [], seats: 'bench', back: 'office', light: '#fff2dc', floor: '#8f8d88', board: '#8f8d88', words: [] },
  phones: { fronts: [], middle: 'phones', back: 'phones', light: '#f6f8fc', floor: '#a4a49e', board: '#c9ccc8', words: [] },
  jewellery: { fronts: [], middle: 'jewellery', back: 'jewellery', light: '#ffe2b4', floor: '#8a6f4c', board: '#8f7a5e', words: [] },
  /** Burgers and fries on trays. */
  fast: { fronts: [], seats: 'fast', back: 'fast', light: '#ffeed8', floor: '#8d8880', board: '#8d8880', words: [] },
  sushi: { fronts: ['cafe_b'], seats: 'cafe', back: 'sushi', light: '#ffdfb4', floor: '#6f675c', board: '#4a3a2c', words: [] },
  sweets: { fronts: ['bakery_b'], back: 'sweets', light: '#fff0e2', floor: '#b3a79c', board: '#d6b4b0', words: [] },
  toys: { fronts: ['gifts_b'], back: 'toys', light: '#fff2dc', floor: '#a4a49e', board: '#8a2a28', words: [] },
  /** Shelves with boxes and bottles that are not food, for tools, pets and the household. */
  goods: { fronts: [], middle: 'grocery', back: 'grocery', light: '#fff6e6', floor: '#a4a49e', board: '#b9b4a8', words: [] },
  /** The kinds before this one keep their places, because the shader knows some of them by number. */
  pizza: { fronts: [], middle: 'pizza', back: 'pizza', light: '#ffe2b8', floor: '#7a5c44', board: '#2f5238', words: [] },
  kebab: { fronts: [], middle: 'kebab', back: 'kebab', light: '#ffeace', floor: '#85807a', board: '#33373a', words: [] },
  wok: { fronts: [], middle: 'wok', back: 'wok', light: '#ffe2bc', floor: '#5f5750', board: '#26282a', words: [] },
}

/** Places in the picture of seats, as the first one and their number. Each room has them in another order, see shopView.js. */
const SEATS = { cafe: [0, 6], restaurant: [3, 5], bench: [8, 1], fast: [9, 3] }

/** Seeds from 0 to 1 are homes and from 1 to 2 offices, and each kind of shop has the next whole number. The rest of the seed varies the room. */
const FIRST = 2
/** A glass door has nothing in front of it. */
const DOOR = 32

const order = ['office', ...Object.keys(KINDS)]
export const SHOP_KINDS = Object.keys(KINDS)
/** How many rows of cells the two pictures have. Each row has four. */
export const ROWS = { fronts: 7, rooms: CELLS.rooms.length / 4 }
/** The usual shops of a shopping centre, for windows without a name. */
export const MALL = ['clothes', 'clothes', 'bags', 'beauty', 'gifts', 'books']

/** The seed of a window in front of a shop. `fraction` is from 0 to 1. */
export function shopSeed(kind, fraction, door = false) {
  const i = SHOP_KINDS.indexOf(kind)
  if (i < 0) throw new Error(`no such kind of shop: ${kind}`)
  // A fraction that rounds up to 1 would change the kind.
  return FIRST + i + Math.min(fraction, 0.999) + (door ? DOOR : 0)
}

export const wordOf = (kind, pick) => {
  const { words } = KINDS[kind]
  return words.length ? pick(words) : null
}

/** The column, the row and the height in cells of a display. tools/shopWindows/pack.py puts the last ones in the lower corner. */
const CORNER = { clothes_a: [2, 5, 2], clothes_b: [3, 5, 2], garland: [0, 6, 1], stars: [1, 6, 1] }
export function frontCell(name) {
  const k = CELLS.fronts.indexOf(name)
  if (k < 0) throw new Error(`no such display: ${name}`)
  return CORNER[name] ?? [k % 4, Math.floor(k / 4), 1]
}
export function roomCell(name) {
  const k = CELLS.rooms.indexOf(name)
  if (k < 0) throw new Error(`no such room: ${name}`)
  return [k % 4, Math.floor(k / 4)]
}

const OFFICE = { fronts: ['sill'], middle: 'office', back: 'office', light: '#f2f6f0', floor: '#5c6468', board: '#d0d2ce' }
const float = (v) => v.toFixed(3)
const linear = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2)
const colour = (hex) => `vec3( ${linear(hex).map(float).join(', ')} )`
const list = (type, name, values) => `const ${type} ${name}[ ${values.length} ] = ${type}[ ${values.length} ]( ${values.join(', ')} );`

/** The table above for the window shader. Index 0 is an office, and index 1 is the first kind of shop. */
export function kindTable() {
  const rows = order.map((name) => KINDS[name] ?? OFFICE)
  const fronts = rows.flatMap(({ fronts }) => [0, 1, 2].map((k) => (fronts.length ? `vec3( ${frontCell(fronts[k % fronts.length]).map(float).join(', ')} )` : 'vec3( 0.0 )')))
  return [
    `const int KINDS = ${rows.length};`,
    list('vec3', 'FRONTS', fronts),
    list('vec4', 'ROOMS', rows.map(({ middle, back }) => `vec4( ${[...(middle ? roomCell(`middle-${middle}`) : [-1, 0]), ...(back ? roomCell(`back-${back}`) : [-1, 0])].map(float).join(', ')} )`)),
    list('vec2', 'SEATS', rows.map(({ seats }) => `vec2( ${(SEATS[seats] ?? [0, 0]).map(float).join(', ')} )`)),
    list('vec3', 'LIGHTS', rows.map(({ light }) => colour(light))),
    list('vec3', 'FLOORS', rows.map(({ floor }) => colour(floor))),
    list('vec3', 'BOARDS', rows.map(({ board }) => colour(board))),
  ].join('\n')
}
