import * as THREE from 'three'
import { SNOW } from '../city/building.js'
import { ESTONIA, flag } from '../city/townHall/flags.js'
import { SURFACE, surfaceValue } from '../city/wallSurfaces.js'
import { rgb } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { columnAt, face } from './parts/building.js'
import { leftToRight } from './parts/frames.js'
import { railing } from './parts/railing.js'
import { disc } from './parts/shapes.js'
import { windowWall } from './parts/windowWall.js'

// The water tower at Õpetaja 9, by the engineer Voldemar Onton and the architect Voldemar Tippel, opened in 1940 or 1941. Offices are below the tank.
// The outline and the height are from the 3D building model of the Land Board. The rest was measured in photos on Wikimedia
// Commons by LA2 (2016) and Loode-Boreaallane (2021), which were only looked at.
export const ids = [716478]

const YELLOW = rgb('#dccf92')
const PALE = rgb('#dfe2da')
const GREEN = rgb('#a5b0a1')
const LINE = rgb('#5d6a5e')
const FRAME = rgb('#e4e6e4')
const IRON = rgb('#23262a')
const LIT = [0.5, 0.36, 0.17]

/** Heights of the parts, from the ground to the top of the parapet. */
const Y = { plinth: 24.7, base: 28.9, band: 46.3, sill: 48.1, columns: 49.1, beam: 53.9, attic: 54.7, cornice: 56.4, roof: 56.7, top: 57.5 }
const STOREY = 3.48
/** Middles of the pilasters along the long and the short sides. The bays at the corners have no windows. */
const LONG = [0.45, 3.08, 5.43, 7.78, 10.13, 12.48, 15.11]
const SHORT = [0.45, 3.13, 5.45, 7.77, 10.48]
const bays = (posts) => posts.slice(2, -1).map((p, i) => (p + posts[i + 1]) / 2)

/** A half-round window. */
function lunette(ctx, w, { s, y, r, far, colour }) {
  const half = { s, y, from: 0, to: 180, parts: far ? 12 : 24 }
  disc(colour === LIT ? ctx.glow : ctx.metal, w, { ...half, r, d: 0.02, colour })
  if (far) return
  disc(ctx.plaster, w, { ...half, r: r + 0.16, inner: r, d: 0.05, colour: PALE })
  for (const a of [45, 90, 135]) disc(ctx.paint, w, { ...half, r, d: 0.04, from: a - 2, to: a + 2, colour: FRAME })
}

function side(ctx, w, posts, { far, random, foot, door }) {
  const near = !far
  const L = w.length
  const axes = bays(posts)
  const box = (x0, x1, y0, y1, d, colour = PALE, snow = false) => ctx.plaster.box(w, x0, x1, y0, y1, 0, d, colour, snow ? { topColour: SNOW } : {})
  const band = (y0, y1, d, colour, snow) => box(-d, L + d, y0, y1, d, colour, snow)
  const options = { far, random, frame: FRAME, panes: 'pair', lit: 0.4 }
  ctx.plaster.surface = surfaceValue(SURFACE.plaster, 0.2)

  // Below: large blocks of plaster with arched windows.
  const low = axes.map((x) => ({ x, w: 1.05, y: 25.5, h: 1.75, light: random() < 0.4 ? 0.7 : 0.02 }))
  if (door) Object.assign(low[1], { y: foot + 0.6, h: 27.25 - foot - 0.6, solid: rgb('#4c3a2c') })
  windowWall(ctx, w.raw, [0, L, foot, Y.base], low, YELLOW, options)
  low.forEach(({ x, light }) => lunette(ctx, w, { s: x, y: 27.25, r: 0.52, far, colour: light > 0.1 ? LIT : IRON }))
  box(0, L, foot, Y.plinth, 0.08, GREEN)
  for (const y of near ? [25.4, 26.25, 27.1, 27.95] : []) {
    let from = 0
    for (const x of [...axes, null]) {
      const to = x === null ? L : x - 0.62
      if (y < 27.6) face(ctx.plaster, w, from, to, y - 0.025, y + 0.025, LINE, 0.01)
      from = (x ?? 0) + 0.62
    }
    if (y > 27.6) face(ctx.plaster, w, 0, L, y - 0.025, y + 0.025, LINE, 0.01)
  }
  // Joints between the blocks of each row, moved by half a block from row to row.
  if (near) [Y.plinth, 25.4, 26.25, 27.1, 27.95].forEach((y, r) => {
    for (let x = 0.9 + (r % 2) * 0.9; x < L - 0.4; x += 1.8) if (r === 4 || axes.every((a) => Math.abs(a - x) > 0.7)) face(ctx.plaster, w, x - 0.025, x + 0.025, y, Math.min(y + 0.85, Y.base - 0.25), LINE, 0.01)
  })
  for (const x of near ? axes : []) box(x - 0.13, x + 0.13, 27.95, Y.base - 0.25, 0.06)
  band(Y.base - 0.22, Y.base + 0.05, 0.28, GREEN, true)

  // Five storeys of offices between tall pilasters.
  const rooms = Array.from({ length: 5 }, (_, k) => axes.map((x) => ({ x, w: 1.3, y: Y.base + 0.95 + k * STOREY, h: 1.55 }))).flat()
  windowWall(ctx, w.raw, [0, L, Y.base, Y.band], rooms, YELLOW, options)
  posts.forEach((x, i) => {
    const half = i % (posts.length - 1) ? 0.34 : 0.45
    box(x - half, x + half, Y.base, Y.band, near ? 0.16 : 0.03)
    for (const [y0, y1, d] of near ? [[Y.band, Y.sill - 0.5, 0.22], [Y.sill - 0.5, Y.sill, 0.34]] : []) box(x - half - 0.05, x + half + 0.05, y0, y1, d)
  })
  for (let k = 1; near && k < 10; k++) for (const x of [posts[0], posts.at(-1)]) {
    const [a, b] = x < 1 ? [0.92, posts[1] - 0.36] : [posts.at(-2) + 0.36, L - 0.92]
    face(ctx.plaster, w, a, b, Y.base + (k * STOREY) / 2 - 0.012, Y.base + (k * STOREY) / 2 + 0.012, LINE, 0.01)
  }

  // Above: columns in front of the tank, with a row of half-round windows over them.
  face(ctx.plaster, w, 0, L, Y.band, Y.sill, YELLOW)
  band(Y.band - 0.05, Y.band + 0.2, 0.2, PALE)
  band(Y.sill - 0.3, Y.sill, 0.3, PALE, true)
  face(ctx.plaster, w, 0, L, Y.sill, Y.beam, YELLOW)
  box(0, L, Y.sill, Y.columns - 0.35, 0.06, GREEN)
  posts.forEach((x, i) => {
    const corner = i % (posts.length - 1) === 0
    box(x - 0.45, x + 0.45, Y.sill, Y.columns, near ? 0.3 : 0.04)
    if (corner || far) box(x - (corner ? 0.4 : 0.27), x + (corner ? 0.4 : 0.27), Y.columns, Y.beam, near ? 0.2 : 0.04)
    else columnAt(ctx.plaster, w.at(x, Y.columns, 0.02), Y.beam - 0.6, 0.27, PALE, 12)
    if (far) return
    // Leaves of the capital, as two rows of small blocks that lean out.
    const half = corner ? 0.45 : 0.3
    box(x - half, x + half, Y.beam - 0.62, Y.beam - 0.55, 0.32)
    box(x - half * 0.92, x + half * 0.92, Y.beam - 0.55, Y.beam - 0.1, 0.27)
    for (let k = 0; k < 4; k++) {
      const s = x - half + ((k + 0.5) * half) / 2
      for (const [y, d] of [[Y.beam - 0.55, 0.33], [Y.beam - 0.33, 0.37]]) box(s - 0.055, s + 0.055, y, y + 0.17, d)
    }
    box(x - half - 0.1, x + half + 0.1, Y.beam - 0.1, Y.beam, 0.4)
  })
  face(ctx.plaster, w, 0, L, Y.beam, Y.cornice, PALE)
  band(Y.beam, Y.beam + 0.35, 0.3, GREEN)
  band(Y.beam + 0.35, Y.attic - 0.1, 0.42, PALE, true)
  for (const x of axes) {
    lunette(ctx, w, { s: x, y: Y.attic + 0.05, r: 0.55, far, colour: IRON })
    box(x - 0.05, x + 0.05, Y.attic + 0.75, Y.cornice, 0.04)
  }
  band(Y.cornice, Y.roof, 0.75, GREEN, true)

  // The parapet has iron railings between its posts.
  const count = posts.length - 1
  for (let k = 0; k <= count; k++) {
    const x = 0.25 + ((L - 0.5) * k) / count
    ctx.plaster.box(w, x - 0.25, x + 0.25, Y.roof, Y.top - 0.12, -0.35, 0, PALE, { back: true })
  }
  ctx.plaster.box(w, 0, L, Y.top - 0.12, Y.top, -0.42, 0.07, PALE, { back: true, topColour: SNOW })
  if (near) railing(ctx, w, { s0: 0.5, s1: L - 0.5, d: -0.17, height: () => Y.roof, posts: 1, post: 0.02, top: 0.55, rails: [[0.55, 0.03], [0.12, 0.03]], bars: 0.3, colour: IRON, far })
}

export function build(ctx, site) {
  const { ring, far, ground } = site
  const foot = Math.min(...ring.map(([x, z]) => ground(x, z))) - 0.8
  const random = rng(site.id)
  const walls = ring.map((p, i) => leftToRight(ring[(i + 1) % ring.length], p))
  walls.forEach((w, i) => side(ctx, w, i % 2 ? LONG : SHORT, { far, random, foot, door: i === 0 }))
  ctx.snow.concave(ring.map(([x, z]) => [x, Y.roof - 0.02, z]), [0, 1, 0], SNOW)

  // A small house for the stairs, and the pole with the flag that flies here on photos since 2021.
  const long = walls[1]
  ctx.plaster.box(long, 6.6, 9, Y.roof - 0.1, 59.1, -6.7, -4.3, PALE, { back: true, topColour: SNOW })
  const [x, y, z] = long.at(7.8, 59.1, -5.5)
  ctx.metal.add(new THREE.CylinderGeometry(0.05, 0.08, 7, far ? 4 : 8, 1, true), new THREE.Matrix4().makeTranslation(x, y + 3.5, z), IRON)
  // It hangs to the east, so that people on Õpetaja street see its side and not its edge.
  flag(ctx, (t) => [x + 0.08, y + 6.9 - t * 1.6, z], [3, 0], [0, 1], ESTONIA, far ? 3 : 8)

  // One lamp over the door, and one that lights the corner to the street.
  for (const [w, s] of [[walls[0], bays(SHORT)[1]], [walls[2], 1.6]]) {
    ctx.glow.box(w, s - 0.12, s + 0.12, 28.1, 28.3, 0.1, 0.3, [2.2, 1.6, 0.9])
    ctx.field.add(...w.at(s, 27.6, 1), '#ffd9a0', 14, 9)
  }
  ctx.colliders.push({ ring })
}
