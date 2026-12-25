import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { area } from '../geo/polygon.js'

const WOOD = '#7a5233'
const DARK = '#3d2a1c'
const GOODS = ['#a8483a', '#d9c48f', '#5f7d5a', '#e6dfd0', '#7f5a3a', '#c98b3f'].map(rgb)
const ROUND = 20

/** A box in the frame `f` of a piece, with its middle at `s`, and its back and front at `d0` and `d1`. */
const box = (builder, f, s, w, y0, y1, d0, d1, colour, topColour = colour) => builder.box(f, s - w / 2, s + w / 2, y0, y1, d0, d1, colour, { back: true, topColour })

const plot = (f, w, d0, d1) => {
  const ring = [[-w / 2, d0], [w / 2, d0], [w / 2, d1], [-w / 2, d1]].map(([s, d]) => {
    const [x, , z] = f.at(s, 0, d)
    return [x, z]
  })
  return { ring: area(ring) > 0 ? ring : ring.reverse() }
}
const post = (f, r) => {
  const [x, , z] = f.at(0, 0, 0)
  return { x, z, r }
}
const disc = (builder, f, r, y0, y1, colour) => {
  const [x, y, z] = f.at(0, (y0 + y1) / 2, 0)
  builder.add(new THREE.CylinderGeometry(r, r, y1 - y0, ROUND), new THREE.Matrix4().setPosition(x, y, z), colour)
}

/**
 * The pieces by their kind. `draw(builder, f, piece)` uses the frame from Room.stand, with the front of the piece at larger
 * `d`, and `collider(f, piece)` has the form of the obstacles in Walker.js.
 */
const KINDS = {
  table: {
    draw(builder, f, { r = 0.36, colour = WOOD }) {
      disc(builder, f, r, 0.72, 0.76, rgb(colour))
      disc(builder, f, 0.035, 0.03, 0.72, rgb(DARK))
      disc(builder, f, r * 0.6, 0, 0.03, rgb(DARK))
    },
    collider: (f, { r = 0.36 }) => post(f, r),
  },
  chair: {
    draw(builder, f, { colour = DARK }) {
      const c = rgb(colour)
      box(builder, f, 0, 0.42, 0.43, 0.47, -0.2, 0.2, c)
      box(builder, f, 0, 0.42, 0.62, 0.9, -0.2, -0.17, c)
      for (const s of [-0.19, 0.19]) {
        box(builder, f, s, 0.035, 0, 0.9, -0.2, -0.165, c)
        box(builder, f, s, 0.035, 0, 0.43, 0.165, 0.2, c)
      }
    },
    collider: (f) => post(f, 0.2),
  },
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
}

function kindOf({ kind }) {
  if (!KINDS[kind]) throw new Error(`There is no furniture of the kind ${kind}`)
  return KINDS[kind]
}

export const drawFurniture = (builder, room, floor) => {
  for (const piece of room.furniture) kindOf(piece).draw(builder, room.stand(piece.at, piece.turn ?? 0, floor), piece)
}

export const furnitureColliders = (room) => room.furniture.map((piece) => kindOf(piece).collider(room.stand(piece.at, piece.turn ?? 0, 0), piece))
