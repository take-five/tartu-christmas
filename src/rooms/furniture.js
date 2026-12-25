import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { BAKERY } from './bakery.js'
import { CAFE } from './cafe.js'
import { CONFECTIONERY } from './confectionery.js'
import { INTERIOR } from './interior.js'
import { ROASTERY } from './roastery.js'
import { box, disc, lump, plot, post, put } from './shapes.js'

const WOOD = '#7a5233'
const GOODS = ['#a8483a', '#d9c48f', '#5f7d5a', '#e6dfd0', '#7f5a3a', '#c98b3f'].map(rgb)
/** Colours above 1 are light. */
const SPARK = [3.4, 2.4, 1.2]

/**
 * The pieces by their kind. `draw(builder, f, piece)` uses the frame from Room.stand, with the front of the piece at larger
 * `d`, and `collider(f, piece)` has the form of the obstacles in Walker.js.
 */
const KINDS = {
  ...CAFE,
  ...BAKERY,
  ...ROASTERY,
  ...CONFECTIONERY,
  ...INTERIOR,
  bench: {
    draw(builder, f, { w, colour = '#5b3a34' }) {
      box(builder, f, 0, w, 0, 0.45, -0.28, 0.25, rgb(colour))
      box(builder, f, 0, w, 0.45, 0.95, -0.28, -0.16, rgb(colour))
    },
    collider: (f, { w }) => plot(f, w, -0.28, 0.25),
  },
  counter: {
    draw(builder, f, { w, h = 1.08, colour = '#5a4634', top = '#d8d0c2' }) {
      box(builder, f, 0, w, 0, h - 0.04, -0.3, 0.3, rgb(colour))
      box(builder, f, 0, w + 0.06, h - 0.04, h, -0.33, 0.34, rgb(top))
    },
    collider: (f, { w }) => plot(f, w, -0.33, 0.34),
  },
  shelf: {
    draw(builder, f, { w, h = 2, boards = 4, colour = WOOD }) {
      const c = rgb(colour)
      box(builder, f, 0, w, 0, h, -0.17, -0.14, c)
      for (const s of [-w / 2 + 0.02, w / 2 - 0.02]) box(builder, f, s, 0.04, 0, h, -0.14, 0.15, c)
      const step = (h - 0.1) / boards
      for (let k = 0; k <= boards; k++) box(builder, f, 0, w, 0.05 + k * step, 0.08 + k * step, -0.14, 0.15, c)
      const count = Math.floor((w - 0.1) / 0.17)
      for (let k = 0; k < boards; k++) for (let n = 0; n < count; n++) {
        // A plain pattern of cups, jars and gaps. It is the same at each visit.
        const kind = (n * 7 + k * 5) % 11
        if (kind > 8) continue
        const y = 0.08 + k * step
        box(builder, f, -w / 2 + 0.13 + n * 0.17, 0.1, y, y + 0.1 + (kind % 4) * 0.055, -0.04, 0.07, GOODS[kind % GOODS.length])
      }
    },
    collider: (f, { w }) => plot(f, w, -0.17, 0.15),
  },
  tree: {
    draw(builder, f, { h = 1.9 }) {
      disc(builder, f, 0.16, 0, 0.25, rgb('#8a5a38'))
      for (let k = 0; k < 4; k++) put(builder, f, new THREE.ConeGeometry(0.52 - k * 0.11, h * 0.36, 14), [0, h * (0.27 + k * 0.17), 0], rgb(k % 2 ? '#23452c' : '#1d3a26'))
      for (let n = 0; n < 40; n++) {
        const up = n / 40
        const r = 0.47 * (1 - up) + 0.03
        lump(builder, f, n % 4 ? [0.013, 0.013] : [0.035, 0.035], [Math.cos(n * 2.4) * r, h * (0.17 + up * 0.72), Math.sin(n * 2.4) * r], n % 4 ? SPARK : rgb(n % 8 ? '#a8302a' : '#c9a24a'))
      }
      lump(builder, f, [0.05, 0.05], [0, h * 0.97, 0], SPARK)
    },
    collider: (f) => post(f, 0.45),
  },
  /** Fir branches with small lamps along a wall. */
  garland: {
    draw(builder, f, { w, y }) {
      const count = Math.floor(w / 0.09)
      for (let n = 0; n < count; n++) {
        const s = -w / 2 + (n + 0.5) * 0.09
        const sag = -0.1 * Math.sin((((s + w / 2) % 1.25) / 1.25) * Math.PI)
        lump(builder, f, [0.065, 0.045], [s, y + sag + (n % 3) * 0.012, 0.05], rgb(n % 2 ? '#234a2e' : '#1b3a25'))
        if (n % 3 === 0) lump(builder, f, [0.012, 0.012], [s, y + sag - 0.02, 0.12], SPARK)
      }
    },
  },
}

/** Adds the pieces of a folder of its own, for example mall/pieces.js. */
export function addKinds(kinds) {
  for (const kind of Object.keys(kinds)) if (KINDS[kind]) throw new Error(`There is already furniture of the kind ${kind}`)
  Object.assign(KINDS, kinds)
}

function kindOf({ kind }) {
  if (!KINDS[kind]) throw new Error(`There is no furniture of the kind ${kind}`)
  return KINDS[kind]
}

export const drawFurniture = (builder, room, floor, pieces = room.furniture) => {
  for (const piece of pieces) kindOf(piece).draw(builder, room.stand(piece.at, piece.turn ?? 0, floor + room.levelOf(piece)), piece)
}

/** Pieces on a wall or on a counter are not obstacles. */
const solidOf = (room) => room.furniture.filter((piece) => kindOf(piece).collider)
const shapeOf = (room, piece) => kindOf(piece).collider(room.stand(piece.at, piece.turn ?? 0, 0), piece)

/** The pieces that keep light from the floor: { shape, low, high }, with the obstacle and two heights above the floor. */
export const blocksOf = (room) => solidOf(room).map((piece) => {
  const [low, high] = kindOf(piece).block ?? [0, piece.h ?? 1]
  return { shape: shapeOf(room, piece), low, high }
})

/** The obstacles. In a hall with several floors a piece is one only on its own floor, unless it is `tall`. */
export const furnitureColliders = (room, floor = 0) => solidOf(room).map((piece) => ({ ...shapeOf(room, piece), ...(room.hall && !piece.tall ? room.limitsOf(piece, floor) : {}) }))
