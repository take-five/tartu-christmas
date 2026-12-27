import * as THREE from 'three'
import { wallOf } from '../../city/facade.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { rng } from '../../random.js'
import { rod } from '../../square/propFrame.js'
import { noise } from '../magic/noise.js'
import { strip } from '../magic/wind.js'
import { markOf, measure, windowsOn } from './read.js'
import { lightWindows } from './house.js'
import { smoke } from './roof.js'
import { cut, reshape } from './shape.js'
import { candles, wallLantern } from './trims.js'

/** Heights above the square, from LEVEL in landmarks/leaningHouse.js. */
const [EAVE, NECK] = [13.6, [7.95, 9.35]]
/** The house leans more with each metre, in metres for a height of 1 m squared. The real lean of 0.046 comes on top. */
const LEAN = 0.0068
const [WINE, CREAM, TEAL, OCHRE] = ['#a02c3c', '#efe0c4', '#2f7478', '#d39a3c'].map(rgb)
const WHITE = [0.8, 0.82, 0.92]
const DARK = rgb('#3a2228')
const [LID, BROW, NOSE, ROSE] = ['#dca594', '#6b4031', '#d47f6d', '#d9707a'].map(rgb)

/** Each second stitch is darker, so wool looks knitted from the street. */
const stitch = (colour, k) => (k % 2 ? colour : colour.map((c) => c * 0.62))

/** Adds a surface through rows of points. `colourOf(row, i)` is the colour of a point. */
function loft(builder, rows, colourOf) {
  let last = null
  rows.forEach((points, k) => {
    const row = points.map(({ p, n }, i) => {
      builder.position.push(...p)
      const l = Math.hypot(...n) || 1
      builder.normal.push(...n.map((v) => v / l))
      builder.color.push(...colourOf(k, i))
      builder.uv.push(p[0], p[2])
      if (builder.surfaces) builder.surf.push(0, 0)
      return builder.position.length / 3 - 1
    })
    if (last) strip(builder, last, row)
    last = row
  })
}

/** A knitted nightcap over the front of the roof. Its tip hangs down on the side to which the house leans. */
function nightcap(ctx, front, eave, near) {
  const [rows, sides] = near ? [39, 48] : [8, 12]
  const half = front.length / 2
  const path = (t) => ({ s: half + 5.6 * t ** 2.3, y: eave + 0.2 + 8 * (1 - (1 - t) ** 1.7) - 4.4 * t ** 5, d: -4.3 + 3.6 * t })
  const list = Array.from({ length: rows + 1 }, (_, k) => {
    const t = k / rows
    const c = path(t)
    const [a, b] = [(half + 1.05) * (1 - t) ** 0.95 + 0.22, 5.5 * (1 - t) ** 0.95 + 0.22]
    // A box at the eaves, and round at the tip.
    const p = 2 / (2 + 5 * (1 - t) ** 5)
    return Array.from({ length: sides + 1 }, (_, i) => {
      const w = (i / sides) * Math.PI * 2
      const [u, v] = [Math.cos(w), Math.sin(w)].map((q) => Math.sign(q) * Math.abs(q) ** p)
      // Ribs of the wool, and soft folds.
      const rib = near ? 1 + 0.018 * Math.sin(w * 40) + 0.05 * (noise(w * 1.3 + 9, t * 7) - 0.5) : 1
      return { p: front.at(c.s + u * a * rib, c.y, c.d + v * b * rib), n: [front.r[0] * u * b + front.n[0] * v * a, 0.5 * Math.min(a, b) + 0.2, front.r[1] * u * b + front.n[1] * v * a] }
    })
  })
  loft(ctx.fabric, list, (k, i) => stitch([WINE, WINE, CREAM, WINE, WINE, TEAL][Math.floor((k / rows) * 13) % 6], k + i))
  // A brim like fur, and a pompom.
  const fur = Array.from({ length: near ? 9 : 5 }, (_, k, { length } = { length: near ? 9 : 5 }) => {
    const turn = (k / (length - 1)) * Math.PI * 2
    return Array.from({ length: sides + 1 }, (_, i) => {
      const w = (i / sides) * Math.PI * 2
      const [u, v] = [Math.cos(w), Math.sin(w)].map((q) => Math.sign(q) * Math.abs(q) ** (2 / 7))
      const thick = 0.55 + (near ? 0.12 * noise(w * 9, k * 1.7) : 0)
      const [out, up] = [Math.cos(turn) * thick, Math.sin(turn) * thick]
      return { p: front.at(half + u * (half + 1.05 + out), eave + 0.3 + up, -4.3 + v * (5.5 + out)), n: [(front.r[0] * u + front.n[0] * v) * out, up, (front.r[1] * u + front.n[1] * v) * out] }
    })
  })
  loft(ctx.snow, fur, (k) => (k > fur.length / 2 ? [0.52, 0.52, 0.76] : WHITE))
  const end = path(1)
  const [x, y, z] = front.at(end.s + 0.2, end.y - 0.7, end.d)
  const tufts = near ? 34 : 1
  const tuft = new THREE.SphereGeometry(near ? 0.42 : 1.1, near ? 7 : 8, 5)
  for (let k = 0; k < tufts; k++) {
    // Evenly over a ball, so that it looks like many short threads.
    const [h, a] = [1 - (2 * (k + 0.5)) / tufts, k * 2.4]
    const far = near ? 0.78 : 0
    ctx.snow.add(tuft, new THREE.Matrix4().makeTranslation(x + Math.cos(a) * Math.sqrt(1 - h * h) * far, y + h * far, z + Math.sin(a) * Math.sqrt(1 - h * h) * far), WHITE)
  }
}

/** A scarf between the two upper floors, over the front and the first metres of each side, with two ends that hang down. */
function scarf(ctx, front, base, near) {
  const [side, L] = [6.2, front.length]
  const corner = 0.42
  // The way of the wool: from the east side over the front to the west side, as [s, d, normal along, normal out].
  const steps = near ? 0.26 : 2
  const way = []
  for (let a = side; a > 0; a -= steps) way.push([-corner, -a, -1, 0])
  way.push([-corner * 0.7, corner * 0.7, -0.7, 0.7])
  for (let s = 0.2; s < L; s += steps) way.push([s, corner, 0, 1])
  way.push([L + corner * 0.7, corner * 0.7, 0.7, 0.7])
  for (let a = 0.2; a < side; a += steps) way.push([L + corner, -a, 1, 0])
  const height = near ? 13 : 3
  const stripe = (k, i) => stitch([TEAL, CREAM, TEAL, OCHRE][Math.floor((k * steps) / 1.05) % 4], k + i)
  const rows = way.map(([s, d, ns, nd], k) => Array.from({ length: height }, (_, i) => {
    const t = i / (height - 1)
    const [bulge, wave] = [Math.sin(t * Math.PI) * 0.26 - 0.2, 0.1 * Math.sin(k * steps * 1.1)]
    return { p: front.at(s + ns * bulge, base + NECK[0] + (NECK[1] - NECK[0]) * t + wave, d + nd * bulge), n: [front.r[0] * ns + front.n[0] * nd, (t - 0.5) * 1.6, front.r[1] * ns + front.n[1] * nd] }
  }))
  loft(ctx.fabric, rows, stripe)
  // The ends below the knot, at the side to which the house leans.
  for (const [s, long, turn] of [[L - 1.15, 3.1, -0.07], [L - 0.35, 2.4, 0.09]]) {
    const parts = near ? 15 : 3
    const list = Array.from({ length: parts + 1 }, (_, k) => {
      const t = k / parts
      return [-1, -0.4, 0.4, 1].map((e) => ({ p: front.at(s + e * 0.42 + turn * t * long, base + NECK[0] + 0.5 - t * long, 0.62 + (1 - e * e) * 0.1 + 0.06 * Math.sin(t * 6)), n: [front.n[0] + front.r[0] * e * 0.4, 0, front.n[1] + front.r[1] * e * 0.4] }))
    })
    loft(ctx.fabric, list, (k, i) => stitch([OCHRE, TEAL, CREAM, TEAL][Math.floor((k / parts) * 5) % 4], k + i))
    if (near) for (let k = 0; k < 7; k++) {
      const a = s + (k / 6 - 0.5) * 0.8 + turn * long
      const y = base + NECK[0] + 0.5 - long
      ctx.fabric.poly([front.at(a - 0.05, y, 0.66), front.at(a + 0.05, y, 0.66), front.at(a + 0.03, y - 0.38, 0.68), front.at(a - 0.03, y - 0.38, 0.68)], [front.n[0], 0, front.n[1]], CREAM)
    }
  }
  ctx.fabric.add(new THREE.SphereGeometry(0.56, near ? 14 : 6, near ? 10 : 4), new THREE.Matrix4().makeScale(1.05, 0.95, 0.6).setPosition(...front.at(L - 0.75, base + NECK[0] + 0.55, 0.52)), TEAL)
}

/** A sleeping face around the upper windows: eyelids over the two closed shutters, brows, a nose with breath, and cheeks. It is large, so that it can be read across the square. */
function sleep(ctx, front, base, near) {
  const parts = near ? 12 : 5
  const half = front.length / 2
  const turn = new THREE.Matrix4().makeRotationY(Math.atan2(front.n[0], front.n[1]))
  const [round, lid, under] = [[], [0, Math.PI / 2], [Math.PI / 2, Math.PI / 2]].map((part) => new THREE.SphereGeometry(1, near ? 20 : 8, near ? 8 : 4, 0, Math.PI * 2, ...part))
  const put = (builder, shape, [s, y, d], size, colour) => builder.add(shape, turn.clone().scale(new THREE.Vector3(...size)).setPosition(...front.at(s, base + y, d)), colour)
  const line = (points, r, colour) => { for (let k = 1; k < points.length; k++) rod(ctx.paint, front.at(...points[k - 1]), front.at(...points[k]), r, colour) }
  for (const side of [-1, 1]) {
    const [s, y] = [half + side * 1.93, 10.62]
    put(ctx.paint, lid, [s, y, 0.12], [0.98, 0.86, 0.3], LID)
    put(ctx.paint, under, [s, y, 0.12], [0.98, 0.6, 0.3], LID)
    const edge = (a, out) => [s + Math.cos(a) * out, base + y + 0.12 - Math.sin(a) * out * 0.66, 0.18 + 0.26 * Math.sin(a) ** 0.5]
    line(Array.from({ length: parts + 1 }, (_, k) => edge((Math.PI * k) / parts, 0.95)), 0.085, DARK)
    for (const a of [0.3, 0.85, 1.4, 1.95, 2.5]) line([edge(a + (Math.PI / 2 - 1.4), 0.95), edge(a + (Math.PI / 2 - 1.4), 1.5)], 0.06, DARK)
    line(Array.from({ length: parts + 1 }, (_, k) => { const t = (k / parts) * 2 - 1; return [s + t * 0.85, base + 11.68 + 0.34 * (1 - t * t), 0.26] }), 0.12, BROW)
    put(ctx.fabric, round, [half + side * 2.75, 9.62, 0.1], [0.46, 0.36, 0.16], ROSE)
  }
  put(ctx.paint, round, [half, 9.95, 0.25], [0.52, 0.46, 0.6], NOSE)
  smoke(ctx, front.at(half + 0.3, base + 9.8, 1), 0.55)
}

/** The Leaning House sleeps while it leans: it has a nightcap and a scarf, and its plan, windows and colours stay. */
export function addLeaningHouse(ctx, { ring, ground, near }, build) {
  const mark = markOf(ctx)
  build()
  const walls = ring.map((_, i) => wallOf(ring, i))
  const front = walls.reduce((best, w) => (!best || w.n[0] * 0.355 + w.n[1] * 0.935 > best.n[0] * 0.355 + best.n[1] * 0.935 ? w : best), null)
  const heights = [0, 0.5, 1].map((t) => { const [x, , z] = front.at(front.length * t, 0, 0.6); return ground(x, z) })
  const base = heights.reduce((a, b) => a + b) / 3
  const random = rng(18)
  for (const wall of walls) {
    const windows = windowsOn(ctx, mark, wall)
    lightWindows(ctx, windows, random)
    // It is dark behind the face, because the house sleeps.
    const { win } = ctx.builders.window
    for (const o of windows) {
      if (wall === front && o.y0 > base + 9) for (let v = o.first; v < o.first + o.count; v++) win[v * 4 + 3] = 0.1
      else if (o.y0 > base + 4.5 && random() < 0.5) candles(ctx, wall, o)
    }
  }
  // The first tilt is that of the real house, which its own module has made for the rest.
  const added = markOf(ctx)
  sleep(ctx, front, base, near)
  nightcap(ctx, front, base + EAVE, near)
  scarf(ctx, front, base, near)
  wallLantern(ctx, front, 0.7, base + 3.2, { near, random })
  reshape(ctx, added, (x, y, z) => { const k = Math.max(0, y - base) * 0.046; return [x + front.r[0] * k, y, z + front.r[1] * k] })
  cut(ctx, mark, base + 1, near)
  const to = measure(front)
  reshape(ctx, mark, (x, y, z) => {
    const h = Math.max(0, y - base)
    // The back stands in its neighbour, so only the front half leans more.
    const depth = -to(x, y, z)[2]
    const k = LEAN * h * h * Math.max(0.25, 1 - Math.max(0, depth - 8) / 24)
    return [x + front.r[0] * k, y, z + front.r[1] * k]
  })
}
