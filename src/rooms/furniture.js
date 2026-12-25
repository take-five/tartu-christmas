import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { area } from '../geo/polygon.js'

const WOOD = '#7a5233'
const DARK = '#3d2a1c'
const GOODS = ['#a8483a', '#d9c48f', '#5f7d5a', '#e6dfd0', '#7f5a3a', '#c98b3f'].map(rgb)
const ROUND = 20
const [LOAF, CRUST, SUGAR, PAPER] = ['#b06a30', '#7d4520', '#efe6da', '#e4ddd0'].map(rgb)
/** Colours above 1 are light. */
const SPARK = [3.4, 2.4, 1.2]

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
const put = (builder, f, geometry, [s, y, d], colour) => builder.add(geometry, new THREE.Matrix4().setPosition(...f.at(s, y, d)), colour)
const disc = (builder, f, r, y0, y1, colour, s = 0, d = 0) => put(builder, f, new THREE.CylinderGeometry(r, r, y1 - y0, r < 0.1 ? 8 : ROUND), [s, (y0 + y1) / 2, d], colour)
const lump = (builder, f, [w, h], at, colour) => put(builder, f, new THREE.SphereGeometry(1, 8, 5).scale(w, h, w), at, colour)

/**
 * The pieces by their kind. `draw(builder, f, piece)` uses the frame from Room.stand, with the front of the piece at larger
 * `d`, and `collider(f, piece)` has the form of the obstacles in Walker.js.
 */
const KINDS = {
  table: {
    draw(builder, f, { r = 0.36, colour = WOOD, cups = 0, vase }) {
      disc(builder, f, r, 0.72, 0.76, rgb(colour))
      disc(builder, f, 0.035, 0.03, 0.72, rgb(DARK))
      disc(builder, f, r * 0.6, 0, 0.03, rgb(DARK))
      for (let k = 0; k < cups; k++) {
        const s = (k ? -1 : 1) * r * 0.6
        disc(builder, f, 0.075, 0.76, 0.77, SUGAR, s, 0.05)
        disc(builder, f, 0.04, 0.77, 0.84, SUGAR, s, 0.05)
      }
      if (!vase) return
      disc(builder, f, 0.055, 0.76, 0.94, SUGAR)
      for (let k = 0; k < 9; k++) lump(builder, f, [0.03, 0.05], [Math.cos(k * 2.4) * 0.09, 1.05 + (k % 3) * 0.06, Math.sin(k * 2.4) * 0.09], rgb('#b9966a'))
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
  stool: {
    draw(builder, f, { colour = DARK }) {
      disc(builder, f, 0.17, 0.62, 0.65, rgb(colour))
      disc(builder, f, 0.025, 0.02, 0.62, rgb(DARK))
      disc(builder, f, 0.14, 0.2, 0.22, rgb(DARK))
      disc(builder, f, 0.19, 0, 0.02, rgb(DARK))
    },
    collider: (f) => post(f, 0.18),
  },
  /** A high board at a window. */
  bar: {
    draw(builder, f, { w, colour = '#b98c5a' }) {
      box(builder, f, 0, w, 0.96, 1.01, -0.25, 0.2, rgb(colour))
      for (const s of [-w / 2 + 0.1, w / 2 - 0.1]) box(builder, f, s, 0.06, 0, 0.96, -0.1, -0.04, rgb(DARK))
    },
    collider: (f, { w }) => plot(f, w, -0.25, 0.2),
  },
  /** An open case of wood with two rows of pastries, cards in front of them and boxes on top. */
  pastries: {
    draw(builder, f, { w, y, colour = '#c79a63' }) {
      const c = rgb(colour)
      for (const s of [-w / 2, 0, w / 2]) for (const d of [-0.26, 0.2]) box(builder, f, s, 0.035, y, y + 0.62, d, d + 0.035, c)
      for (const [level, depth] of [[0, 0], [0.31, 0.06], [0.62, 0]]) box(builder, f, 0, w + 0.035, y + level, y + level + 0.025, -0.26 + depth, 0.235 - depth, c)
      const count = Math.floor(w / 0.15)
      for (const [k, level] of [0.025, 0.335].entries()) for (let n = 0; n < count; n++) for (const d of [-0.12, 0.05]) {
        const kind = Math.floor(n / 4 + k * 3) % 4
        const at = (h) => [-w / 2 + 0.11 + n * 0.15, y + level + h, d]
        if (kind === 0) {
          disc(builder, f, 0.05, y + level, y + level + 0.08, LOAF, at(0)[0], d)
          lump(builder, f, [0.055, 0.035], at(0.085), n % 2 ? SUGAR : rgb('#a8483a'))
        } else if (kind === 1) lump(builder, f, [0.068, 0.045], at(0.03), LOAF)
        else if (kind === 2) {
          lump(builder, f, [0.066, 0.05], at(0.03), CRUST)
          lump(builder, f, [0.045, 0.025], at(0.07), SUGAR)
        } else lump(builder, f, [0.07, 0.032], at(0.025), rgb('#c98b4a'))
        if (n % 4 === 1 && d > 0) box(builder, f, at(0)[0], 0.07, y + level, y + level + 0.06, 0.13, 0.135, PAPER)
      }
      for (let n = 0; n < 7; n++) box(builder, f, -w * 0.3 + n * 0.27, 0.25, y + 0.645, y + 0.76 + (n % 3 ? 0.11 : 0), -0.2, 0.06, n % 4 === 3 ? rgb('#a9794c') : PAPER)
    },
  },
  /** Two rows of upright tiles on a wall. */
  tiles: {
    draw(builder, f, { w, y, h }) {
      const count = Math.floor(w / 0.075)
      for (let row = 0; row < 2; row++) for (let n = 0; n < count; n++) box(builder, f, -w / 2 + (n + 0.5) * 0.075, 0.069, y + (row * h) / 2, y + ((row + 1) * h) / 2 - 0.006, 0, 0.012, rgb(['#9a5a30', '#8a4c28', '#a8683a'][(n * 5 + row * 2) % 3]))
    },
  },
  /** Two boards on a wall with loaves and paper bags. */
  bread: {
    draw(builder, f, { w, y, colour = '#c79a63' }) {
      for (const level of [0, 0.42]) {
        box(builder, f, 0, w, y + level, y + level + 0.035, 0, 0.28, rgb(colour))
        for (let n = 0; n < Math.floor(w / 0.24); n++) {
          const s = -w / 2 + 0.15 + n * 0.24
          if ((n + (level ? 2 : 0)) % 5 === 4) box(builder, f, s, 0.16, y + level + 0.035, y + level + 0.31, 0.08, 0.2, rgb('#a9794c'))
          else lump(builder, f, [0.11, 0.075], [s, y + level + 0.1, 0.14], n % 2 ? LOAF : CRUST)
        }
      }
    },
  },
  oven: {
    draw(builder, f) {
      const steel = rgb('#8d9193')
      box(builder, f, 0, 0.9, 0, 1.9, -0.35, 0.33, steel)
      for (const y of [0.55, 1.2]) {
        box(builder, f, -0.06, 0.66, y, y + 0.5, 0.33, 0.34, rgb('#0d0c0c'))
        box(builder, f, -0.06, 0.58, y + 0.16, y + 0.2, 0.34, 0.345, [1.5, 0.75, 0.3])
        box(builder, f, 0.35, 0.03, y, y + 0.5, 0.34, 0.39, rgb('#c4c8ca'))
      }
    },
    collider: (f) => plot(f, 0.9, -0.35, 0.33),
  },
  /** A menu or a poster on a wall. The lines are strokes, because a room has no letters. */
  board: {
    draw(builder, f, { w, h, y, lines, colour = '#23211f', frame = '#c79a63' }) {
      box(builder, f, 0, w, y, y + h, 0, 0.03, rgb(frame))
      box(builder, f, 0, w - 0.07, y + 0.035, y + h - 0.035, 0.03, 0.034, rgb(colour))
      // A poster has a drawing of a cruffin.
      if (!lines) {
        const spot = (r, up, c, d) => put(builder, f, new THREE.CylinderGeometry(r, r * 0.8, 0.002, ROUND).rotateX(Math.PI / 2), [0, y + h * up, d], c)
        box(builder, f, 0, w * 0.36, y + h * 0.28, y + h * 0.48, 0.034, 0.036, LOAF)
        spot(w * 0.23, 0.54, CRUST, 0.038)
        spot(w * 0.15, 0.6, SUGAR, 0.041)
        return
      }
      for (let n = 0; n < lines; n++) {
        const [long, up] = [w * (n ? 0.3 + ((n * 7) % 4) * 0.06 : 0.55), y + h - 0.16 - (n * (h - 0.28)) / lines]
        box(builder, f, n ? -w * 0.42 + long / 2 : 0, long, up, up + (n ? 0.025 : 0.055), 0.034, 0.036, PAPER)
        if (n) box(builder, f, w * 0.36, 0.09, up, up + 0.025, 0.034, 0.036, PAPER)
      }
    },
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

function kindOf({ kind }) {
  if (!KINDS[kind]) throw new Error(`There is no furniture of the kind ${kind}`)
  return KINDS[kind]
}

export const drawFurniture = (builder, room, floor) => {
  for (const piece of room.furniture) kindOf(piece).draw(builder, room.stand(piece.at, piece.turn ?? 0, floor), piece)
}

/** The pieces that keep light from the floor: { shape, low, high }, with the obstacle and two heights above the floor. */
export const blocksOf = (room) => room.furniture.filter((piece) => kindOf(piece).collider).map((piece) => {
  const { collider, block } = kindOf(piece)
  const [low, high] = block ?? [0, piece.h ?? 1]
  return { shape: collider(room.stand(piece.at, piece.turn ?? 0, 0), piece), low, high }
})

/** Pieces on a wall or on a counter are not obstacles. */
export const furnitureColliders = (room) => room.furniture.filter((piece) => kindOf(piece).collider).map((piece) => kindOf(piece).collider(room.stand(piece.at, piece.turn ?? 0, 0), piece))
