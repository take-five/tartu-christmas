import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { lettering, widthOf } from '../../landmarks/parts/lettering.js'
import { addKinds } from '../furniture.js'
import { box, disc, leg, lump, plot, post, put } from '../shapes.js'
import { spark } from './pieces.js'
import { COVER } from './surfaces.js'

const [CONCRETE, STEEL, SLAT, BLACK, ASH, RED, GREEN, OAK, WHITE, LEAF, LEAF_DARK, FIR, FIR_DARK, STRAW, CREAM, GREY, BARK, POT, BROWN, COPPER, COPPER_LINE] =
  ['#a8a49c', '#b4b2ad', '#4a2c20', '#1b1c1d', '#77716a', '#a81e26', '#8fa03c', '#b9844c', '#e8e6e0', '#66763f', '#47582f', '#2b5836', '#1d4028', '#d9b65c', '#eadfc8', '#8b8d92', '#6a5038', '#d8d5ce', '#8a4f2a', '#c4661a', '#5a2a0c'].map(rgb)
const LIGHT = [2, 1.92, 1.75]
const [SUN, LETTERS] = [[2.1, 1.35, 0.55], [0.75, 0.5, 0.27]]
const [LOG, ...TIMBER] = ['#8a5a30', '#4a3524', '#5a4330', '#6b523b'].map(rgb)
const BOXES = ['#2f5f8f', '#3a7f8a', '#c9c4b8', '#8a8d92', '#e8e6e0'].map(rgb)
const BOTTLES = ['#2f4a2a', '#5a2f16', '#c9b06a', '#1b1c1d', '#9fb4b8'].map(rgb)
const CLOTHES = ['#2b3a5a', '#7d2430', '#c9b79a', '#3f5b46', '#20232a', '#8a8d92', '#b98a94'].map(rgb)

/** Things that look the same at each visit. */
const spread = (n) => Math.abs((Math.sin(n * 78.233) * 43758.5453) % 1)
const TURN = 2.39996

/** A flat heart with its middle at `at`. It is seen from both sides. */
function heart(builder, f, [s, y, d], size, colour, turn = 0) {
  const shape = new THREE.Shape()
  shape.moveTo(0, -0.62)
  shape.bezierCurveTo(-0.25, -0.35, -0.62, -0.05, -0.55, 0.28)
  shape.bezierCurveTo(-0.48, 0.55, -0.12, 0.55, 0, 0.27)
  shape.bezierCurveTo(0.12, 0.55, 0.48, 0.55, 0.55, 0.28)
  shape.bezierCurveTo(0.62, -0.05, 0.25, -0.35, 0, -0.62)
  put(builder, f, new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false, curveSegments: 3 }).scale(size, size, size).rotateY(turn), [s, y, d], colour)
}

/** A star of straw with eight points. */
function strawStar(builder, f, at, r, turn = 0) {
  for (let k = 0; k < 8; k++) put(builder, f, new THREE.ConeGeometry(r * 0.13, r, 4, 1, true).translate(0, r / 2, 0).rotateZ((k * Math.PI) / 4).rotateY(turn), at, STRAW)
}

/** A box without the faces that nobody sees on a shelf. */
const front = (builder, f, s, w, y0, y1, d0, d1, colour) => builder.box(f, s - w / 2, s + w / 2, y0, y1, d0, d1, colour, { bottom: false })

/** A pair of shoes with the toes to the front. */
function shoes(builder, f, s, y, d, n) {
  const colour = CLOTHES[Math.floor(spread(n) * CLOTHES.length)]
  for (const side of [-0.055, 0.055]) {
    front(builder, f, s + side, 0.085, y, y + 0.05, d - 0.13, d + 0.13, colour)
    front(builder, f, s + side, 0.075, y + 0.05, y + 0.11, d - 0.13, d + 0.02, colour)
  }
}

addKinds({
  /** A round column of raw concrete. `rings` are the heights of its steel rings with lamps. */
  roundColumn: {
    draw(builder, f, { h = 3.9, r = 0.42, rings = [] }) {
      builder.surface = COVER.concrete
      put(builder, f, new THREE.CylinderGeometry(r, r, h, 24, 1, true), [0, h / 2, 0], CONCRETE)
      builder.surface = COVER.plain
      for (const y of rings) {
        disc(builder, f, r + 0.05, y, y + 0.22, STEEL)
        for (let k = 0; k < 6; k++) {
          const [c, s] = [Math.cos((k * Math.PI) / 3), Math.sin((k * Math.PI) / 3)]
          leg(builder, f, [c * r, y + 0.1, s * r], [c * (r + 0.55), y + 0.02, s * (r + 0.55)], 0.035, STEEL)
          disc(builder, f, 0.24, y - 0.02, y + 0.05, STEEL, c * (r + 0.62), s * (r + 0.62))
          disc(builder, f, 0.19, y - 0.03, y - 0.02, LIGHT, c * (r + 0.62), s * (r + 0.62))
        }
      }
    },
    collider: (f, { r = 0.42 }) => post(f, r + 0.03),
  },
  /** A round bench of dark slats around a column. */
  roundBench: {
    draw(builder, f, { r0 = 0.72, r1 = 1.32 }) {
      const slats = 44
      for (let k = 0; k < slats; k++) {
        const a = (k * Math.PI * 2) / slats
        const wide = (Math.PI * 2 * r1) / slats - 0.025
        const slat = new THREE.BufferGeometry().copy(new THREE.BoxGeometry(wide, 0.05, r1 - r0))
        const p = slat.attributes.position
        // The slats are narrower at the inner side.
        for (let i = 0; i < p.count; i++) if (p.getZ(i) < 0) p.setX(i, (p.getX(i) * r0) / r1)
        put(builder, f, slat.translate(0, 0.43, (r0 + r1) / 2).rotateY(a), [0, 0, 0], SLAT)
      }
      for (let k = 0; k < 8; k++) {
        const [c, s] = [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)]
        for (const r of [r0 + 0.05, r1 - 0.06]) leg(builder, f, [c * r, 0, s * r], [c * r, 0.41, s * r], 0.022, BLACK)
        leg(builder, f, [c * r0, 0.38, s * r0], [c * r1, 0.38, s * r1], 0.018, BLACK)
      }
    },
    collider: (f, { r1 = 1.32 }) => post(f, r1),
  },
  /** A wide bush with thin leaves, as high as a person and a half. */
  bamboo: {
    draw(builder, f, { h = 2.7, r = 0.95 }) {
      put(builder, f, new THREE.CylinderGeometry(0.48, 0.38, 0.6, 20), [0, 0.3, 0], POT)
      for (let k = 0; k < 9; k++) leg(builder, f, [Math.cos(k * TURN) * 0.2, 0.55, Math.sin(k * TURN) * 0.2], [Math.cos(k * TURN) * r * 0.55, h * (0.7 + 0.25 * spread(k)), Math.sin(k * TURN) * r * 0.55], 0.009, BARK)
      for (let n = 0; n < 500; n++) {
        const up = 0.1 + 0.9 * ((n + 0.5) / 500)
        const out = r * Math.sin(Math.PI * Math.min(1, 0.22 + up * 0.72)) * (0.3 + 0.7 * spread(n))
        const leaf = new THREE.ConeGeometry(0.062, 0.39, 3, 1, true).scale(1, 1, 0.3).rotateX(1.3 + spread(n + 7) * 1.3).rotateY(n * TURN)
        put(builder, f, leaf, [Math.cos(n * TURN) * out, 0.6 + up * (h - 0.6), Math.sin(n * TURN) * out], n % 3 ? LEAF : LEAF_DARK)
      }
      for (let n = 0; n < 40; n++) spark(builder, f, 0.013, [Math.cos(n * TURN) * r * 0.85, 0.9 + (n / 40) * (h - 1.2), Math.sin(n * TURN) * r * 0.85])
    },
    collider: (f) => post(f, 0.6),
  },
  /** The seats of the chicken restaurant in the hall: red benches in pairs on one side, a long green bench on the other, and a high table at the end. */
  foodSeats: {
    draw(builder, f, { w = 10.8, d = 4.2 }) {
      const [left, right] = [-w / 2, w / 2]
      const plank = (s0, s1, d0, d1, h) => box(builder, f, (s0 + s1) / 2, s1 - s0, 0, h, d0, d1, ASH, BLACK)
      plank(left, right, -d / 2, -d / 2 + 0.12, 1.05)
      plank(left, right, d / 2 - 0.12, d / 2, 1.05)
      plank(right - 0.12, right, -d / 2 + 0.12, -d / 2 + 1.5, 1.05)
      plank(right - 0.12, right, d / 2 - 1.5, d / 2 - 0.12, 1.05)
      plank(left, left + 0.12, -d / 2, d / 2, 1.25)
      box(builder, f, left + 0.4, 0.5, 1.02, 1.07, -d / 2 + 0.3, d / 2 - 0.3, RED)
      for (let k = 0; k < 4; k++) {
        const e = (k / 3 - 0.5) * (d - 1.2)
        disc(builder, f, 0.17, 0.7, 0.74, RED, left + 0.95, e)
        disc(builder, f, 0.03, 0, 0.7, BROWN, left + 0.95, e)
      }
      const pairs = 5
      const step = (w - 2.2) / pairs
      for (let k = 0; k < pairs; k++) {
        const s = left + 1.7 + step * (k + 0.5)
        const e = -d / 2 + 0.8
        for (const side of [-1, 1]) {
          box(builder, f, s + side * 0.68, 0.36, 0, 0.45, e - 0.6, e + 0.55, RED)
          box(builder, f, s + side * 0.88, 0.09, 0, 1, e - 0.65, e + 0.58, RED)
        }
        box(builder, f, s, 0.7, 0.72, 0.75, e - 0.6, e + 0.5, OAK)
        disc(builder, f, 0.04, 0, 0.72, BLACK, s, e)
        // A tray with a red cup and a box.
        box(builder, f, s, 0.3, 0.75, 0.765, e - 0.1, e + 0.15, BLACK)
        put(builder, f, new THREE.CylinderGeometry(0.042, 0.032, 0.14, 10), [s - 0.08, 0.83, e], RED)
        box(builder, f, s + 0.06, 0.12, 0.765, 0.84, e - 0.04, e + 0.08, WHITE)
      }
      box(builder, f, 0.75, w - 1.8, 0, 0.45, d / 2 - 0.62, d / 2 - 0.12, GREEN)
      box(builder, f, 0.75, w - 1.8, 0.45, 0.98, d / 2 - 0.24, d / 2 - 0.12, GREEN)
      for (let k = 0; k < 6; k++) {
        const s = left + 2.1 + k * ((w - 3) / 5.4)
        const e = d / 2 - 0.95
        box(builder, f, s, 0.65, 0.72, 0.75, e - 0.33, e + 0.33, OAK)
        disc(builder, f, 0.035, 0, 0.72, BLACK, s, e)
        box(builder, f, s, 0.4, 0.42, 0.46, e - 0.82, e - 0.44, BROWN)
        box(builder, f, s, 0.4, 0.46, 0.86, e - 0.84, e - 0.8, BROWN)
        for (const [p, q] of [[-0.17, -0.8], [0.17, -0.8], [-0.17, -0.47], [0.17, -0.47]]) leg(builder, f, [s + p, 0, e + q], [s + p, 0.42, e + q], 0.018, BLACK)
      }
      // Fir branches with lamps on the two long walls.
      for (const e of [-d / 2 + 0.06, d / 2 - 0.06]) for (let n = 0; n < w * 9; n++) {
        const s = left + 0.15 + ((w - 0.3) * n) / (w * 9)
        put(builder, f, new THREE.ConeGeometry(0.045, 0.2, 4, 1, true).rotateX(0.7 + 1.8 * spread(n)).rotateY(n * TURN), [s, 1.09, e], n % 3 ? FIR : FIR_DARK)
        if (n % 3 === 0) spark(builder, f, 0.013, [s, 1.15, e + 0.04])
      }
    },
    collider: (f, { w = 10.8, d = 4.2 }) => plot(f, w, -d / 2, d / 2),
  },
  /** The information desk of light wood, with a white sign. */
  infoDesk: {
    draw(builder, f, { w = 3 }) {
      box(builder, f, 0, w, 0, 0.12, -0.32, 0.36, STEEL)
      box(builder, f, 0, w, 0.12, 1.04, -0.36, 0.4, OAK)
      box(builder, f, 0, w + 0.06, 1.04, 1.08, -0.4, 0.46, OAK)
      box(builder, f, -w * 0.28, w * 0.32, 0.45, 0.9, 0.36, 0.401, BROWN)
      box(builder, f, w * 0.1, 0.55, 1.2, 1.55, -0.2, -0.17, BLACK)
      for (let k = 0; k < 5; k++) box(builder, f, w * 0.26 + k * 0.13, 0.1, 1.08, 1.26 + (k % 2) * 0.05, 0.1, 0.13, [RED, WHITE, STRAW, GREEN, CREAM][k])
      for (const s of [-w / 2 + 0.1, w / 2 - 0.1]) disc(builder, f, 0.025, 1.08, 2.35, STEEL, s, 0)
      box(builder, f, 0, w, 2.35, 2.85, -0.05, 0.05, BLACK)
      lettering(builder, f, 'INFO', { s: 0, y: 2.48, height: 0.24, width: 0.9, weight: 0.17, d: 0.052, depth: 0.012, colour: LIGHT, sides: false })
    },
    collider: (f, { w = 3 }) => plot(f, w + 0.06, -0.4, 0.46),
  },
  /** The fir of the main hall with knitted hearts, red and cream balls and stars of straw. */
  heartTree: {
    draw(builder, f, { h = 5.6, r = 1.6 }) {
      disc(builder, f, 0.55, 0, 0.5, BROWN)
      disc(builder, f, 0.09, 0.4, h * 0.9, BARK)
      disc(builder, f, r * 0.3, 0.75, h * 0.45, FIR_DARK)
      const count = 1300
      const place = (n, up, out) => [Math.cos(n * TURN) * (r * (1 - up) + out), 0.6 + up * (h - 0.8), Math.sin(n * TURN) * (r * (1 - up) + out)]
      for (let n = 0; n < count; n++) {
        const up = (n / count) ** 1.3
        const reach = r * (1 - up) * (0.8 + 0.28 * spread(n)) + 0.05
        const branch = new THREE.ConeGeometry(0.085 * (1 - up * 0.4), 0.6 * (1 - up * 0.5), 5, 1, true).scale(1, 1, 0.5).rotateX(1.62 + 0.4 * spread(n + 9)).translate(0, 0, reach - 0.25).rotateY(n * TURN)
        put(builder, f, branch, [0, 0.65 + up * (h - 0.8), 0], n % 3 ? FIR : FIR_DARK)
      }
      for (let n = 0; n < 260; n++) spark(builder, f, 0.018, place(n + 0.5, (n / 260) ** 1.25, 0.06))
      for (let n = 0; n < 54; n++) put(builder, f, new THREE.SphereGeometry(0.07 + (n % 3) * 0.02, 10, 7), place(n * 1.7, (n / 54) ** 1.2, 0.05), n % 2 ? RED : CREAM)
      for (let n = 0; n < 30; n++) {
        const [s, y, e] = place(n * 2.3 + 4, (n / 30) ** 1.2 * 0.92, 0.12)
        const turn = Math.PI / 2 - (n * 2.3 + 4) * TURN
        if (n % 3) heart(builder, f, [s, y, e], 0.24, RED, turn)
        else strawStar(builder, f, [s, y, e], 0.15, turn)
      }
      strawStar(builder, f, [0, h - 0.02, 0], 0.3)
      strawStar(builder, f, [0, h - 0.02, 0], 0.3, Math.PI / 2)
    },
    collider: (f, { r = 1.6 }) => post(f, r * 0.9),
  },
  /** A curved band of dark stone in the floor. `points` are places along its middle from `at`, each with its width: [u, v, w]. */
  floorBand: {
    draw(builder, f, { points, colour = '#55575a' }) {
      const line = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))).getPoints(points.length * 5).map((p) => p.toArray())
      const sides = line.map(([u, v, w], k) => {
        const [a, b] = [line[Math.max(0, k - 1)], line[Math.min(line.length - 1, k + 1)]]
        const long = Math.hypot(b[0] - a[0], b[1] - a[1])
        const [x, z] = [((b[1] - a[1]) / long) * (w / 2), ((a[0] - b[0]) / long) * (w / 2)]
        return [[u - x, v - z], [u + x, v + z]]
      })
      const at = ([u, v]) => f.at(u, 0.008, -v)
      builder.surface = COVER.slabs
      for (let k = 1; k < sides.length; k++) builder.poly([at(sides[k - 1][0]), at(sides[k - 1][1]), at(sides[k][1]), at(sides[k][0])], [0, 1, 0], rgb(colour))
      builder.surface = COVER.plain
    },
  },
  /** Clothes on hangers in a shop that the player can walk through: a rail on two feet, or with `isWall` two rails and a shelf on a panel. */
  clothesRail: {
    draw(builder, f, { w = 1.8, isWall, n: first = 0 }) {
      const clothes = (y, long, d) => {
        builder.box(f, -w / 2, w / 2, y, y + 0.03, d - 0.015, d + 0.015, BLACK, { back: true })
        const count = Math.floor(w / 0.09)
        for (let n = 0; n < count; n++) {
          const part = Math.floor(n / 5) + first + (y > 1.6 ? 2 : 0)
          const low = y - long * (0.72 + 0.28 * spread(part + 1))
          box(builder, f, -w / 2 + 0.08 + (n * (w - 0.16)) / (count - 1), 0.05, low, y - 0.03, d - 0.21, d + 0.21, CLOTHES[part % CLOTHES.length].map((v) => v * (0.85 + 0.3 * spread(n))))
        }
      }
      if (!isWall) {
        clothes(1.5, 1, 0)
        for (const s of [-w / 2, w / 2]) {
          box(builder, f, s, 0.03, 0, 1.53, -0.015, 0.015, BLACK)
          box(builder, f, s, 0.04, 0, 0.03, -0.26, 0.26, BLACK)
        }
        return
      }
      box(builder, f, 0, w + 0.1, 0, 2.6, 0, 0.04, ASH)
      clothes(1.05, 0.85, 0.27)
      clothes(2.05, 0.8, 0.27)
      box(builder, f, 0, w, 2.2, 2.24, 0.04, 0.45, OAK)
      for (let n = 0; n < w / 0.4 - 1; n++) box(builder, f, -w / 2 + 0.3 + n * 0.4, 0.3, 2.24, 2.32 + 0.16 * spread(n + first), 0.08, 0.4, CLOTHES[(n * 2 + first) % CLOTHES.length])
    },
    collider: (f, { w = 1.8, isWall }) => (isWall ? plot(f, w + 0.1, 0, 0.5) : plot(f, w + 0.06, -0.26, 0.26)),
  },
  /** A wall of copper glass with thin lines and a red screen, beside the door of a shop. */
  copperWall: {
    draw(builder, f, { w, h = 3.02 }) {
      box(builder, f, 0, w, 0, h, 0, 0.16, COPPER)
      for (let y = 0.24; y < h; y += 0.28) box(builder, f, 0, w - 0.06, y, y + 0.012, 0.16, 0.164, COPPER_LINE)
      if (w > 1.5) box(builder, f, 0, 0.8, 0.95, 2.35, 0.16, 0.2, [1.1, 0.06, 0.08])
    },
  },
  greyChair: {
    draw(builder, f) {
      box(builder, f, 0, 0.66, 0.16, 0.46, -0.3, 0.36, GREY)
      box(builder, f, 0, 0.72, 0.4, 1.08, -0.4, -0.24, GREY)
      for (const s of [-0.39, 0.39]) box(builder, f, s, 0.14, 0.16, 0.64, -0.38, 0.36, GREY)
      for (const s of [-0.36, 0.36]) for (const d of [-0.32, 0.3]) leg(builder, f, [s, 0, d], [s, 0.18, d], 0.025, OAK)
    },
    collider: (f) => plot(f, 0.92, -0.4, 0.36),
  },
  /** Red hearts and stars of straw on threads, two on each. `w` by `d` metres, below the height `y`. */
  heartDrop: {
    draw(builder, f, { w, d, y, count = 12, drop = 1.2 }) {
      for (let n = 0; n < count; n++) {
        const [s, e] = [(((n * 0.618034 + 0.31) % 1) - 0.5) * w, (((n * 0.414214 + 0.17) % 1) - 0.5) * d]
        const low = y - 0.8 - (drop - 0.5) * spread(n)
        box(builder, f, s, 0.004, low + 0.1, y, e - 0.002, e + 0.002, STEEL)
        const turn = spread(n + 3) * 3
        heart(builder, f, [s, low, e], 0.38, RED, turn)
        if (n % 2) strawStar(builder, f, [s, low + 0.52, e], 0.21, turn)
        else heart(builder, f, [s, low + 0.5, e], 0.28, RED, turn + 0.4)
      }
    },
  },
  /** Doors of a lift in a white wall. */
  steelLift: {
    draw(builder, f, { w = 1.5 }) {
      box(builder, f, 0, w, 0, 2.4, 0, 0.03, BLACK)
      for (const side of [-0.29, 0.29]) box(builder, f, side, 0.56, 0.02, 2.2, 0.03, 0.04, STEEL)
      lump(builder, f, [0.02, 0.02], [w / 2 - 0.1, 1.15, 0.04], [3.5, 1.6, 0.5])
      lettering(builder, f, 'LIFT', { s: 0, y: 2.55, height: 0.17, width: 0.55, weight: 0.17, d: 0.01, depth: 0.004, colour: BLACK, sides: false })
    },
  },
  /** A high shelf with shoes above and boxes below, at a wall. */
  shoeRack: {
    draw(builder, f, { w, n: first }) {
      box(builder, f, 0, w, 0, 2.2, 0, 0.03, WHITE)
      for (const y of [0.9, 1.3, 1.7, 2.1]) box(builder, f, 0, w, y, y + 0.03, 0.03, 0.34, WHITE)
      for (let k = 0; k * 0.36 < w - 0.3; k++) {
        const s = -w / 2 + 0.2 + k * 0.36
        for (const y of [0.05, 0.26, 0.47, 0.68]) front(builder, f, s, 0.33, y, y + 0.19, 0.03, 0.3, BOXES[Math.floor(spread(k + y * 9 + first) * BOXES.length)])
        for (const y of [0.93, 1.33, 1.73]) shoes(builder, f, s, y, 0.18, k + y * 3 + first)
      }
    },
    collider: (f, { w }) => plot(f, w, 0, 0.36),
  },
  /** A low table with shoes. */
  shoeTable: {
    draw(builder, f, { w, n: first }) {
      box(builder, f, 0, w, 0.62, 0.68, -0.4, 0.4, OAK)
      box(builder, f, 0, w - 0.3, 0.05, 0.62, -0.28, 0.28, WHITE)
      for (let k = 0; k * 0.4 < w - 0.3; k++) for (const d of [-0.2, 0.2]) shoes(builder, f, -w / 2 + 0.22 + k * 0.4, 0.68, d, k * 2 + d * 5 + first)
    },
    collider: (f, { w }) => plot(f, w, -0.4, 0.4),
  },
  /** The bar of the pub in the wall behind it: old boards, a light top, bottles, and the lit half circle with the head of a wanderer. */
  pubBar: {
    draw(builder, f, { w, words }) {
      const boards = (y0, y1, d) => {
        const count = Math.round(w / 0.2)
        for (let k = 0; k < count; k++) box(builder, f, (k + 0.5) * (w / count) - w / 2, w / count - 0.012, y0, y1, d - 0.05, d, TIMBER[Math.floor(spread(k * 3 + y0) * TIMBER.length)])
      }
      const [front, top] = [1.9, 1.1]
      box(builder, f, 0, w - 0.02, 0, top - 0.02, front - 0.5, front - 0.05, TIMBER[1])
      boards(0.1, top - 0.02, front)
      box(builder, f, 0, w + 0.1, top - 0.02, top + 0.04, front - 0.55, front + 0.14, OAK)
      box(builder, f, 0, w - 0.02, 2.3, 3.4, front - 0.45, front - 0.05, TIMBER[1])
      boards(2.3, 3.4, front)
      box(builder, f, 0, w + 0.06, 2.24, 2.32, front - 0.45, front + 0.04, OAK)
      for (const s of [-w / 2 + 0.12, -w / 6, w / 6, w / 2 - 0.12]) box(builder, f, s, 0.18, top, 2.3, front - 0.35, front - 0.17, TIMBER[2])
      for (const s of [-0.35, -0.12, 0.12, 0.35]) disc(builder, f, 0.04, 2.22, 2.24, LIGHT, s * w, front - 0.25)
      // Shelves with bottles on the wall.
      for (const y of [1.25, 1.65, 2.05]) {
        box(builder, f, 0, w - 0.4, y, y + 0.04, 0, 0.26, OAK)
        for (let k = 0; k * 0.17 < w - 0.7; k++) if (spread(k + y) > 0.15) {
          const [s, colour] = [-w / 2 + 0.35 + k * 0.17, BOTTLES[Math.floor(spread(k * 5 + y) * BOTTLES.length)]]
          for (const [r0, r1, low, high] of [[0.036, 0.036, 0.04, 0.2], [0.036, 0.012, 0.2, 0.3]]) put(builder, f, new THREE.CylinderGeometry(r1, r0, high - low, 6, 1, true), [s, y + (low + high) / 2, 0.13], colour)
        }
      }
      // The sign: a man with a hat before the sun, and his bundle on a stick.
      const at = (s, y, d) => f.at(s - w * 0.22, y, front + d)
      const shape = (points, d, colour) => builder.concave(points.map(([s, y]) => at(s, y, d)), [f.n[0], 0, f.n[1]], colour)
      shape(Array.from({ length: 15 }, (_, k) => [Math.cos((k * Math.PI) / 14) * 0.42, 0.62 + Math.sin((k * Math.PI) / 14) * 0.38]), 0.006, SUN)
      shape([[-0.02, 0.62], [0.2, 0.62], [0.2, 0.72], [0.24, 0.76], [0.2, 0.84], [-0.02, 0.84]], 0.012, TIMBER[0])
      shape([[-0.12, 0.83], [0.3, 0.83], [0.3, 0.855], [0.19, 0.87], [0.17, 0.95], [0, 0.95], [-0.02, 0.87], [-0.12, 0.855]], 0.013, TIMBER[0])
      shape([[-0.44, 0.8], [-0.4, 0.82], [0, 0.66], [0, 0.62]], 0.011, TIMBER[0])
      words.forEach((word, k) => lettering(builder, f, word, { s: -w * 0.22 + k * 0.18, y: 0.4 - k * 0.2, height: 0.15, width: widthOf(word) * 0.15, weight: 0.17, d: front + 0.004, depth: 0.004, colour: LETTERS, sides: false }))
      // Three small lit panes in the boards.
      for (const y of [0.25, 0.53, 0.81]) box(builder, f, w * 0.3, 0.16, y, y + 0.2, front, front + 0.006, SUN)
    },
    collider: (f, { w }) => plot(f, w + 0.1, 0, 2.04),
  },
  /** A table between two benches below a roof of thin boards on four logs. */
  pergola: {
    draw(builder, f, { w, d }) {
      for (const s of [-w / 2, w / 2]) {
        for (const e of [-d / 2, d / 2]) disc(builder, f, 0.12, 0, 2.5, LOG, s, e)
        leg(builder, f, [s, 2.58, -d / 2 - 0.2], [s, 2.58, d / 2 + 0.2], 0.1, LOG)
      }
      for (let e = -d / 2 - 0.1; e < d / 2 + 0.15; e += 0.24) box(builder, f, 0, w + 0.5, 2.68, 2.72, e - 0.06, e + 0.06, LOG)
      for (const e of [-d / 4, d / 4]) lump(builder, f, [0.09, 0.12], [0, 2.3, e], SUN)
      box(builder, f, 0, 0.8, 0.68, 0.74, -d / 2 + 0.4, d / 2 - 0.4, OAK)
      box(builder, f, 0, 0.3, 0, 0.68, -0.3, 0.3, LOG)
      for (const s of [-w / 2 + 0.3, w / 2 - 0.3]) {
        box(builder, f, s, 0.44, 0, 0.46, -d / 2 + 0.3, d / 2 - 0.3, TIMBER[0])
        box(builder, f, s * 1.25, 0.12, 0.46, 1.05, -d / 2 + 0.3, d / 2 - 0.3, TIMBER[0])
      }
    },
    collider: (f, { w, d }) => plot(f, w + 0.2, -d / 2 - 0.1, d / 2 + 0.1),
  },
})
