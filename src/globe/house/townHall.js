import * as THREE from 'three'
import { wallOf } from '../../city/facade.js'
import { EAVE, LEDGE, RED_TOP } from '../../city/townHall/plan.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { rng } from '../../random.js'
import { icicle } from '../magic/icicles.js'
import { split } from '../magic/bend.js'
import { markOf, measure, startIn, windowsOn } from './read.js'
import { lightWindows } from './house.js'
import { HALO } from './roof.js'
import { cut, reshape, swell, tallRoof } from './shape.js'
import { BELL, belfryHeight } from '../../city/townHall/tower.js'
import { bow, candles, firBox, garland, wallLantern } from './trims.js'

const GOLD = rgb('#e8b24a')
const COPPER = rgb('#4f8584')
const INK = rgb('#2a1a18')
const FIR = ['#1f4a34', '#2a6142'].map(rgb)
const LOOK = { colour: rgb('#7a2e25') }
/** The ridge above the square, from ROOF in city/townHall.js. */
const RIDGE = EAVE + 9.6
/** The tower is this much wider than the real one. The steep roof makes it higher in the same way. */
const WIDER = 1.42
const STEEP = 1.38
/** The tower stands this much higher, so that the roof can rise to it below the clocks, in metres. */
const LIFT = 1.3
/** The share of the bend of the town that the tower does not take. With all of it the tower seems to slide off the roof. */
const UPRIGHT = 0.92

const matrix = (frame, s, y, d) => new THREE.Matrix4().makeRotationY(Math.atan2(frame.n[0], frame.n[1])).setPosition(...frame.at(s, y, d))

/** A clock as large as the tower allows, which the visitors can read from the arch. */
function clock(ctx, frame, y, d, near) {
  const m = matrix(frame, 0, y, d)
  const part = (builder, geometry, colour) => builder.add(geometry, m, colour)
  part(ctx.glow, new THREE.CircleGeometry(1.72, near ? 36 : 14), [1.7, 1.12, 0.48])
  part(ctx.metal, new THREE.TorusGeometry(1.8, 0.17, near ? 8 : 4, near ? 36 : 14), GOLD)
  if (near) part(ctx.metal, new THREE.TorusGeometry(1.16, 0.035, 4, 32).translate(0, 0, 0.04), GOLD)
  for (let h = 0; h < 12; h++) part(ctx.paint, new THREE.BoxGeometry(h % 3 ? 0.09 : 0.17, h % 3 ? 0.26 : 0.4, 0.03).translate(0, 1.4, 0.05).rotateZ((h / 12) * Math.PI * 2), INK)
  for (const [angle, length, width] of [[-Math.PI / 3, 1.32, 0.12], [Math.PI * 0.805, 0.9, 0.18]]) part(ctx.paint, new THREE.BoxGeometry(width, length, 0.05).translate(0, length / 2 - 0.1, 0.1).rotateZ(-angle), INK)
}

/** A star with thick points. */
function star(ctx, [x, y, z], size, turn) {
  const tips = Array.from({ length: 16 }, (_, i) => { const r = i % 2 ? 0.36 : i % 4 ? 0.72 : 1; return [Math.sin((i * Math.PI) / 8) * r * size, Math.cos((i * Math.PI) / 8) * r * size] })
  const [c, s] = [Math.cos(turn), Math.sin(turn)]
  for (const side of [-1, 1]) tips.forEach((p, i) => {
    const q = tips[(i + 1) % 16]
    const at = ([a, b], d) => [x + c * a + s * d, y + b, z - s * a + c * d]
    ctx.glow.poly([at([0, 0], side * size * 0.3), at(p, 0), at(q, 0)], [s * side, 0, c * side], i % 2 ? [7, 4.4, 1.4] : [5.4, 2.9, 0.8])
  })
}

/** A wreath with lamps and a bow around the relief in the gable. */
function wreath(ctx, wall, s, y, d, r, random, near) {
  const count = near ? 26 : 9
  for (let k = 0; k < count; k++) {
    const a = (k / count) * Math.PI * 2
    const m = matrix(wall, s + Math.cos(a) * r, y + Math.sin(a) * r, d)
    ctx.fabric.add(new THREE.IcosahedronGeometry(near ? 0.3 : 0.45, 0), m, random.pick(FIR))
    ctx.bulbs.add(...wall.at(s + Math.cos(a) * r, y + Math.sin(a) * r, d + 0.32), [7, 3.8, 1.2], 0.07, 0.3)
  }
  if (near) bow(ctx, wall, s, y - r, d + 0.35, 0.62)
}

/** The share of the foot of the tower at a place beside it, from 1 at its walls to 0 on the roof. */
function footAt(s, d) {
  const [half, wide] = [1.9, 4.4]
  return Math.max(0, 1 - Math.hypot(Math.max(0, Math.abs(s) - half), Math.max(0, Math.abs(d) - half)) / wide)
}

/** The wall of the town hall above the square. */
const frontOf = (walls) => walls.reduce((best, w) => (w.length > 25 && (!best || w.n[0] > best.n[0]) ? w : best), null)

/** The place of the tower and the form of the roof below it. The page needs it for the bell. */
function plan(ring, ground, bend) {
  const walls = ring.map((_, i) => wallOf(ring, i))
  const front = frontOf(walls)
  const [fx, , fz] = front.at(front.length / 2, 0, 2.6)
  const base = ground(fx, fz)
  const eave = base + EAVE + 0.4
  const tall = tallRoof(eave, walls, { steep: STEEP, out: 0.5 })
  const middle = [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length)
  const ridge = tall(middle[0], base + RIDGE, middle[1], false)[1]
  const heightOf = (y) => tall(middle[0], base + RIDGE + y, middle[1], false)[1] + LIFT
  const { r, n } = front
  const frame = { r, n, at: (s, y, d) => [middle[0] + r[0] * s + n[0] * d, y, middle[1] + r[1] * s + n[1] * d] }
  // The tower is only a little crooked. This takes away most of the bend that comes later, in all directions, because a tall narrow thing shows it most.
  const still = bend.at(middle[0], ridge, middle[1])
  const upright = (x, y, z) => {
    const sway = 0.2 * Math.sin(Math.max(0, y - ridge) / 3.2)
    const p = [x + r[0] * sway, y, z + r[1] * sway]
    const move = bend.at(...p)
    return p.map((v, k) => v - (move[k] - still[k]) * UPRIGHT)
  }
  return { walls, front, base, eave, tall, ridge, heightOf, frame, upright }
}

/** The front wall of the town hall, the ground before it, and the place [x, y, z] where the bell hangs after all bends. */
export function bellPlace({ ring }, ground, bend) {
  const { front, base, frame, heightOf, upright } = plan(ring, ground, bend)
  const p = upright(...frame.at(0, heightOf(belfryHeight), 0))
  const move = bend.at(...p)
  return { front, base, bell: p.map((v, k) => v + move[k]) }
}

/** The bell of the city is a lamp without a rope. The page hangs a bell that swings in its place, see ../wake/Bell.js. */
function takeBell({ position, color }, from) {
  for (let v = from; v < position.length / 3; v++) if (BELL.every((c, k) => color[v * 3 + k] === c)) for (let k = 0; k < 3; k++) position[v * 3 + k] = position[from * 3 + k]
}

/** The town hall is the most magical house of the square: a tall crooked tower with a great clock and a star, garlands, and warm light. */
export function addTownHall(ctx, { ring, ground, near, bend }, build) {
  const mark = markOf(ctx)
  build()
  takeBell(ctx.glow, startIn(mark, ctx.glow).vertex)
  const { walls, front, base, eave, tall, ridge, heightOf, frame, upright } = plan(ring, ground, bend)
  const { r, n } = front
  const random = rng(1789)
  cut(ctx, mark, eave - 0.2, near)
  reshape(ctx, mark, tall)

  const inTower = measure(frame)
  // The roof rises in a curve to the walls of the tower, so the tower grows out of it. In front the roof is far below its ridge and climbs more.
  split(ctx.roof, () => true, { from: startIn(mark, ctx.roof).index, longest: (x, y, z) => { const [s, , d] = inTower(x, y, z); return footAt(s, d) ? (near ? 0.9 : 3) : Infinity } })
  reshape(ctx, mark, (x, y, z, isRoof) => {
    const [s, , d] = inTower(x, y, z)
    const share = isRoof ? footAt(s, d) : 0
    if (share > 0) return [x, y + (1.25 - (y - ridge) * 0.06) * share ** 1.6, z].map((v, k, p) => v + (upright(...p)[k] - v) * share)
    if (isRoof || y < ridge - 3 || Math.abs(s) > 3 || Math.abs(d) > 3) return [x, y, z]
    // The lamps along the ridge stay on the roof.
    if (Math.abs(d) < 0.5 && Math.abs(Math.abs(s) - 1.8) > 0.15 && y < ridge + 0.6 && y > ridge - 0.5) return [x, y, z]
    // The urns of the tower stand beside its round cornice, and here a visitor would see that.
    const isUrn = y > heightOf(7.05) - LIFT && Math.min(Math.abs(s), Math.abs(d)) > 1.5
    const wide = isUrn ? WIDER * 0.76 : WIDER
    // The wider foot must still stand in the steep roof.
    return upright(...frame.at(s * wide, y < ridge - 0.5 ? y - 6 : y + LIFT, d * wide))
  })
  // The tower is almost black, and the night behind it is dark. Old copper shows its form.
  for (const { b, vertex } of mark.builders) if (b === ctx.paint || b === ctx.metal) for (let v = vertex; v < b.position.length / 3; v++) {
    if (b.position[v * 3 + 1] < ridge - 2 || Math.max(...b.color.slice(v * 3, v * 3 + 3)) > 0.05) continue
    COPPER.forEach((c, k) => { b.color[v * 3 + k] = c })
  }
  const added = markOf(ctx)
  for (let k = 0; k < 4; k++) {
    const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][k]
    const y = ridge + 1.95 + LIFT
    const side = { r: r.map((v, i) => v * c - n[i] * s), n: n.map((v, i) => v * c + r[i] * s) }
    side.at = (a, h, d) => { const [x, , z] = frame.at(0, h, 0); return [x + side.r[0] * a + side.n[0] * d, h, z + side.r[1] * a + side.n[1] * d] }
    clock(ctx, side, y, 2.62, near)
  }
  const top = heightOf(13.6)
  const tip = frame.at(0, top, 0)
  star(ctx, tip, 1.7, Math.atan2(n[0], n[1]))
  ctx.bulbs.add(...tip, [0.75, 0.42, 0.16], 5.5, HALO)
  ctx.bulbs.add(...frame.at(0, ridge + 2 + LIFT, 3.4), [0.2, 0.12, 0.055], 6, HALO)
  reshape(ctx, added, upright)
  for (const [y, d, power] of [[ridge + 2, 5.5, 60], [ridge + 9, 4.5, 40]]) for (const side of [-1, 1]) ctx.field.add(...frame.at(side * 2.5, y, side * d), '#ffae5c', power, 13)

  for (const wall of walls) {
    const windows = windowsOn(ctx, mark, wall)
    lightWindows(ctx, windows, random)
    for (const o of windows) if (o.y0 > base + LEDGE) candles(ctx, wall, o)
    if (wall !== front) continue
    if (near) for (const o of windows) if (o.y0 > base + LEDGE && o.y0 < base + 8) firBox(ctx, wall, o, LOOK, random)
  }
  // Ropes of fir along the grey ledge and the eaves, with a bow on each knot.
  const L = front.length
  const spots = Array.from({ length: 9 }, (_, k) => 0.5 + ((L - 1) * k) / 8)
  for (const [y, d, sag] of [[base + RED_TOP - 0.1, 0.42, 0.55], [eave - 0.5, 0.95, 0.7]]) {
    for (let k = 1; k < spots.length; k++) garland(ctx, front.at(spots[k - 1], y, d), front.at(spots[k], y, d), sag, random, near, { thick: 0.2 })
    if (near) for (const s of spots) bow(ctx, front, s, y, d + 0.22, 0.42)
  }
  wreath(ctx, front, L / 2, eave + 1.55, 0.85, 1.3, random, near)
  for (const s of [L / 2 - 4.4, L / 2 + 4.4, 1.7, L - 1.7]) wallLantern(ctx, front, s, base + 3.1, { near, random, power: 26 })
  // Warm light climbs up the front, so that it stands out from the cold hill behind it.
  for (const s of [3, 9.5, L / 2, L - 9.5, L - 3]) for (const [y, power] of [[6.5, 20], [11.5, 22]]) ctx.field.add(...front.at(s, base + y, 2.6), '#ffa256', power, 10)
  for (const s of [0.4, 1.3, 2.1, L - 0.5, L - 1.2, L - 2.4]) {
    const long = 1.2 + random() * 1.6
    icicle(ctx.snow, front.at(s, eave + 0.1, 1.15), long, 0.1 + long * 0.045, near ? 7 : 4)
  }
  cut(ctx, mark, base + 3, near)
  reshape(ctx, mark, swell(base, eave, walls, { belly: 0.22, sag: -0.4 }))
}
