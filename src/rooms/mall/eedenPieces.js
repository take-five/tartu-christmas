import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { addKinds } from '../furniture.js'
import { box, disc, lump, plot, post, put } from '../shapes.js'
import { spark } from './pieces.js'
import { COVER } from './surfaces.js'

const [RED, GOLD, WHITE, FIR, FIR_DARK, STEEL, POST, BLUE, ROOF] = ['#a3141f', '#d8b566', '#eceae5', '#245033', '#183822', '#a9a9a6', '#efeeea', '#3f6fae', '#d9d7d2'].map(rgb)
const GLOBE = [2.6, 2.5, 2.3]
const TURN = 2.39996

/** Things that look the same at each visit. */
const spread = (n) => Math.abs((Math.sin(n * 78.233) * 43758.5453) % 1)

/** A bow of four loops on a lid, as points of a flat ribbon around its middle. */
const LOOPS = [0, 1, 2, 3].map((k) => (k * Math.PI) / 2 + Math.PI / 4)

addKinds({
  /** Strings of small lamps with red and golden balls between them, `w` by `d` metres, from the height `y` down to about `low`. */
  lightCurtain: {
    draw(builder, f, { w, d, y, low, count = 40 }) {
      for (let n = 0; n < count; n++) {
        const [s, e] = [(((n * 0.618034 + 0.2) % 1) - 0.5) * w, (((n * 0.414214 + 0.1) % 1) - 0.5) * d]
        const end = low + (y - low) * 0.3 * spread(n)
        box(builder, f, s, 0.004, end, y, e - 0.002, e + 0.002, STEEL)
        for (let h = end; h < y - 0.1; h += 0.27) spark(builder, f, 0.015, [s, h + 0.08 * spread(n + h), e])
        if (n % 3 === 2) continue
        const size = 0.055 + 0.075 * spread(n + 5)
        put(builder, f, new THREE.SphereGeometry(size, 10, 7), [s, end + (y - end) * (0.1 + 0.75 * spread(n + 9)), e], n % 3 ? GOLD : RED)
      }
    },
  },
  /** A present that hangs on one corner: red cloth with a golden ribbon, or with `isWire` a golden frame with lamps and a red ribbon. `y` is its middle. */
  hangingGift: {
    draw(builder, f, { y, size, turn = 0, isWire }) {
      const tilt = new THREE.Matrix4().makeRotationY((turn * Math.PI) / 180).multiply(new THREE.Matrix4().makeRotationZ(0.62)).multiply(new THREE.Matrix4().makeRotationX(0.5))
      const part = (geometry, colour) => put(builder, f, geometry.applyMatrix4(tilt), [0, y, 0], colour)
      const block = (w, h, d, at = [0, 0, 0]) => new THREE.BoxGeometry(w, h, d).translate(...at)
      const [half, wide, ribbon] = [size / 2, size * 0.17, isWire ? RED : GOLD]
      if (isWire) {
        for (const a of [-half, half]) for (const b of [-half, half]) {
          part(block(size, 0.025, 0.025, [0, a, b]), GOLD)
          part(block(0.025, size, 0.025, [a, 0, b]), GOLD)
          part(block(0.025, 0.025, size, [a, b, 0]), GOLD)
        }
        for (let n = 0; n < 70; n++) {
          const at = new THREE.Vector3(...[1, 2, 3].map((k) => (spread(n * 3 + k) - 0.5) * size)).applyMatrix4(tilt)
          spark(builder, f, 0.016, [at.x, y + at.y, at.z])
        }
      } else part(block(size, size, size), RED)
      const thick = size + 0.012
      part(block(wide, thick, thick), ribbon)
      part(block(thick, thick, wide), ribbon)
      for (const a of LOOPS) part(new THREE.TorusGeometry(size * 0.17, size * 0.035, 5, 10).scale(1, 0.75, 2.2).translate(size * 0.2, 0, 0).rotateY(a).translate(0, half + size * 0.13, 0), ribbon)
      part(new THREE.SphereGeometry(size * 0.08, 8, 6).translate(0, half + size * 0.1, 0), ribbon)
      box(builder, f, 0, 0.008, y + size * 0.6, y + size * 0.6 + 1.4, -0.004, 0.004, STEEL)
    },
  },
  /** A narrow fir with white and golden balls and a star of wire. */
  ballTree: {
    draw(builder, f, { h = 3, r = 0.62 }) {
      disc(builder, f, 0.3, 0, 0.32, GOLD)
      disc(builder, f, r * 0.45, 0.35, h * 0.5, FIR_DARK)
      const count = 520
      for (let n = 0; n < count; n++) {
        const up = (n / count) ** 1.2
        const reach = r * (1 - up) * (0.85 + 0.25 * spread(n)) + 0.05
        const branch = new THREE.ConeGeometry(0.07 * (1 - up * 0.4), 0.36, 4, 1, true).scale(1, 1, 0.5).rotateX(1.75 + 0.4 * spread(n + 9)).translate(0, 0, reach - 0.14).rotateY(n * TURN)
        put(builder, f, branch, [0, 0.4 + up * (h - 0.55), 0], n % 3 ? FIR : FIR_DARK)
      }
      const place = (n, up, out) => [Math.cos(n * TURN) * (r * (1 - up) + out), 0.36 + up * (h - 0.55), Math.sin(n * TURN) * (r * (1 - up) + out)]
      for (let n = 0; n < 110; n++) spark(builder, f, 0.014, place(n + 0.5, (n / 110) ** 1.2, 0.07))
      for (let n = 0; n < 64; n++) put(builder, f, new THREE.SphereGeometry(n % 5 ? 0.05 : 0.095, 9, 6), place(n * 1.7, (n / 64) ** 1.2 * 0.95, 0.05), n % 5 ? WHITE : GOLD)
      for (let k = 0; k < 7; k++) put(builder, f, new THREE.ConeGeometry(0.018, 0.3, 4, 1, true).translate(0, 0.15, 0).rotateZ((k * Math.PI * 2) / 7), [0, h - 0.05, 0], [2.6, 2, 1])
    },
    collider: (f, { r = 0.62 }) => post(f, r),
  },
  /** A plain white column. */
  whitePost: {
    draw: (builder, f, { h, w = 0.36 }) => box(builder, f, 0, w, 0, h, -w / 2, w / 2, POST),
    collider: (f, { w = 0.36 }) => plot(f, w + 0.04, -w / 2 - 0.02, w / 2 + 0.02),
  },
  /** The upper side of a shop that stands free below an opening. `points` are places in the room, and `y` is the height. */
  lid: {
    draw(builder, f, { points, y }) {
      const flat = points.map((p) => new THREE.Vector2(...p))
      for (const triangle of THREE.ShapeUtils.triangulateShape(flat, [])) builder.poly(triangle.map((i) => f.at(points[i][0], y, -points[i][1])), [0, 1, 0], ROOF)
    },
  },
  /** A row of single blue tiles in the floor beside an opening. */
  blueSquares: {
    draw(builder, f, { w }) {
      for (let s = -w / 2 + 0.3; s < w / 2; s += 0.6) builder.poly([[s - 0.15, -0.15], [s + 0.15, -0.15], [s + 0.15, 0.15], [s - 0.15, 0.15]].map(([a, d]) => f.at(a, 0.006, d)), [0, 1, 0], BLUE)
    },
  },
  /** White globes in a row that hang from the lower side of an escalator above a counter. */
  globes: {
    draw(builder, f, { w, y, count = 6 }) {
      for (let k = 0; k < count; k++) {
        const s = ((k + 0.5) / count - 0.5) * w
        box(builder, f, s, 0.008, 3.02, y, -0.004, 0.004, STEEL)
        lump(builder, f, [0.13, 0.13], [s, 2.9, 0], GLOBE)
        lump(builder, f, [0.045, 0.045], [s, 3.05, 0], RED)
      }
    },
  },
})
