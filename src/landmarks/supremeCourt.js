import { rgb } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { bays, chimney, cornice, course, facade, hipRoof, slope, wound } from './classic.js'
import { axes, block, snowOn } from './gothic.js'

const WALL = rgb('#d5d3c0')
const WHITE = rgb('#eceae2')
const FRAME = rgb('#6b4a3e')
const ROOF = rgb('#8d97a0')
const IRON = rgb('#2a2c2e')
const [FLOOR, EAVES, TOP] = [4.9, 10.6, 14.1]

export const ids = [30235208]

/** Long house on the slope. Its main front looks to the north, across the road from the cathedral. */
export function build(ctx, site) {
  const near = !site.far
  const base = Math.max(...[-430, -420, -400, -380].map((x) => site.ground(x, 80 + (x + 411) * 0.55 - 27)), site.ground(-371, 81))
  const f = axes([-405, 82], 0.503, base)
  const look = { colour: WALL, frame: FRAME, trim: WHITE, lit: 0.12, near, random: rng(site.id), hood: true }
  const foot = Math.min(...site.ring.map(([x, z]) => site.ground(x, z))) - 0.4 - base
  // Ground rises behind the house, so windows near the slope sit above it.
  const above = (wall, o) => site.ground(...((p) => [p[0], p[2]])(wall.at(o.s, 0, 0.4))) - base < o.y - 0.2
  const walls = (wall, [a, b], floors, top, n) => {
    const openings = bays(b - a, n, 0.7).flatMap((s) => floors.map(([y, h]) => ({ s: a + s, w: 1.1, y, h }))).filter((o) => above(wall, o))
    facade(ctx, wall, [a, b], [foot, top], openings, look)
  }
  const two = [[1.5, 2], [FLOOR + 1.3, 2.4]]
  const three = [...two, [11, 1.6]]

  walls(f.north(18.8), [-33.9, -12.6], two, EAVES, 7)
  walls(f.north(18.8), [9.1, 29.9], two, EAVES, 7)
  walls(f.south(-0.4), [-38.2, -12.6], two, EAVES, 7)
  walls(f.south(-0.4), [9.1, 29.9], two.slice(1), EAVES, 6)
  walls(f.south(-0.4), [-12.6, 9.1], three.slice(1), TOP, 7)
  walls(f.west(-12.6), [-0.4, 18.8], [[11.2, 1.4]], TOP, 3)
  walls(f.east(9.1), [-0.4, 18.8], [[11.2, 1.4]], TOP, 3)
  walls(f.west(-33.9), [15.1, 18.8], [two[1]], EAVES, 1)
  walls(f.north(15.1), [-38.2, -33.9], [two[1]], EAVES, 1)

  // Three-storey middle part with the main door and a balcony.
  const middle = bays(21.7, 7, 0.8).map((s) => s - 12.6)
  const front = middle.flatMap((s, k) => [
    k === 3 ? { s, w: 1.7, y: 0.4, h: 2.7, door: rgb('#5c4035') } : { s, w: 1.1, y: 1.5, h: 2 },
    { s, w: 1.15, y: k === 3 ? FLOOR + 0.5 : FLOOR + 1.3, h: k === 3 ? 3.2 : 2.4 },
    { s, w: 1.1, y: 11, h: 1.6, bars: [1, 1] },
  ])
  facade(ctx, f.north(18.8), [-12.6, 9.1], [foot, TOP], front, look)
  balcony(ctx, f, middle[3], near)

  // End towards the road, with a street door and wide windows in the middle.
  const east = f.east(29.9)
  facade(ctx, east, [-0.4, 18.8], [foot, EAVES], [
    ...[3, 15.4].flatMap((s) => two.map(([y, h]) => ({ s, w: 1.15, y, h }))),
    { s: 9.2, w: 2, y: 1.9, h: 1.9, bars: [2, 2] }, { s: 9.2, w: 2.2, y: FLOOR + 1.2, h: 2.6, bars: [2, 2] },
  ], look)

  westEnd(ctx, f, look, foot)
  const parts = [
    { box: [-33.9, -12.6, -0.4, 18.8], y: EAVES, rise: 2.9, hips: [1, 0] },
    { box: [9.1, 29.9, -0.4, 18.8], y: EAVES, rise: 2.9, hips: [0, 1] },
    { box: [-12.6, 9.1, -0.4, 18.8], y: TOP, rise: 3, hips: [1, 1] },
  ]
  for (const { box: [s0, s1, t0, t1], y, rise, hips } of parts) {
    const ring = wound(f.ring(s0, s1, t0, t1))
    if (s0 > -33) cornice(ctx, ring, base + y, WHITE, { near })
    const line = wound([f.point(s0, t0), f.point(s1, t0), f.point(s1, t1), f.point(s0, t1)])
    hipRoof(ctx, line, base + y, rise, ROOF, { hips })
    ctx.colliders.push({ ring })
  }
  // The corner at the west end is cut out for the side door.
  const outline = (east) => wound([[-38.2, -0.4], [east, -0.4], [east, 18.8], [-33.9, 18.8], [-33.9, 15.1], [-38.2, 15.1]].map((p) => f.point(...p)))
  cornice(ctx, outline(-12.6), base + EAVES, WHITE, { near })
  const whole = outline(29.9)
  course(ctx, whole, base + FLOOR, 0.24, 0.09, WHITE)
  if (near) course(ctx, whole, base + FLOOR + 0.75, 0.1, 0.06, WHITE)
  if (near) for (const [wall, at] of [[f.north(18.8), [-33.9, -12.6, 9.1, 29.9]], [east, [-0.4, 18.8]]]) {
    for (const s of at) for (let y = 0.6, k = 0; y < EAVES - 0.7; y += 0.46, k++) {
      if (Math.abs(y - FLOOR) < 0.35) continue
      const w = k % 2 ? 0.55 : 0.8
      ctx.plaster.box(wall, s === at[0] ? s : s - w, s === at[0] ? s + w : s, y, y + 0.4, 0, 0.06, WHITE)
    }
  }
  for (const [s, t, y] of [[-28, 5, 13], [-22, 13, 13], [-15, 9, 14.5], [-6, 5, 17], [3, 13, 17], [14, 9, 14.6], [21, 6, 14], [25, 13, 13]]) {
    chimney(ctx, f.point(s, t), base + y - 1.6, base + y + 0.9, WHITE, 0.9)
  }

  // Low rear wings.
  for (const [s0, s1, t0, t1, y, rise] of [[-19.6, 24.6, -19.8, -6.5, 7.5, 1.2], [-3.7, 19.9, -6.5, -0.4, 4.6, 0.5], [24.6, 29.5, -13.9, -6.5, 7.4, 0.6]]) {
    // The lowest wing has one storey.
    const row = [y > 6 ? 4.3 : 1.6, 1.7]
    walls(f.south(t0), [s0, s1], [row], y, Math.round((s1 - s0) / 3.4))
    walls(f.north(t1), [s0, s1], [row], y, Math.round((s1 - s0) / 3.4))
    walls(f.west(s0), [t0, t1], [row], y, 3)
    walls(f.east(s1), [t0, t1], y > 6 ? [[1.4, 1.8], row] : [row], y, 3)
    const ring = wound(f.ring(s0, s1, t0, t1))
    hipRoof(ctx, wound([f.point(s0, t0), f.point(s1, t0), f.point(s1, t1), f.point(s0, t1)]), base + y, rise, ROOF, { over: 0.35 })
    ctx.colliders.push({ ring })
  }

  const lamp = f.at(middle[3], 19.6, 3.6)
  ctx.field.add(...lamp, '#ffd2a0', 12, 10)
  ctx.glow.box(f.north(18.8), middle[3] - 0.12, middle[3] + 0.12, 3.3, 3.55, 0.1, 0.32, [5, 3.4, 1.8])
  ctx.field.add(...f.at(-35.5, 17, 3), '#ffd2a0', 7, 8)
}

function balcony(ctx, f, s, near) {
  const wall = f.north(18.8)
  ctx.plaster.box(wall, s - 1.9, s + 1.9, FLOOR + 0.2, FLOOR + 0.42, 0, 1.2, WHITE)
  snowOn(ctx, wall, s - 1.85, s + 1.85, FLOOR + 0.42, 0, 1.12, 0.07)
  for (const d of [-1.4, 1.4]) ctx.plaster.box(wall, s + d - 0.12, s + d + 0.12, FLOOR - 0.4, FLOOR + 0.2, 0, 0.8, WHITE)
  ctx.metal.box(wall, s - 1.88, s + 1.88, FLOOR + 1.4, FLOOR + 1.46, 1.1, 1.16, IRON, { back: true })
  for (const d of [-1.88, 1.82]) ctx.metal.box(wall, s + d, s + d + 0.06, FLOOR + 1.4, FLOOR + 1.46, 0, 1.16, IRON)
  for (let k = 0; k <= (near ? 24 : 6); k++) {
    const x = s - 1.86 + (3.7 * k) / (near ? 24 : 6)
    ctx.metal.box(wall, x, x + 0.025, FLOOR + 0.45, FLOOR + 1.42, 1.11, 1.14, IRON, { back: true })
  }
}

/** Plain end wall with wide windows, an attic and a covered side door. */
function westEnd(ctx, f, look, foot) {
  const wall = f.west(-38.2)
  const wide = (y, h) => ({ s: 7.4, w: 2.7, y, h, bars: [3, 2] })
  const slim = (s, y) => ({ s, w: 0.75, y, h: 2.4, bars: [1, 2] })
  facade(ctx, wall, [-0.4, 15.1], [foot, EAVES], [wide(1.4, 2.3), wide(FLOOR + 1.1, 2.9), slim(3, FLOOR + 1.3), slim(12, FLOOR + 1.3), slim(12, 1.4)], { ...look, trim: null })
  facade(ctx, wall, [4, 10.8], [EAVES, 13.2], [6.4, 8.4].map((s) => ({ s, w: 1.05, y: EAVES + 0.5, h: 1.8 })), { ...look, trim: null })
  for (const t of [4, 10.8]) facade(ctx, t < 5 ? f.south(t) : f.north(t), [-38.2, -31], [EAVES, 13.2], [], look)
  // The attic ends above the slope of the main roof.
  facade(ctx, f.east(-31), [4, 10.8], [EAVES, 13.5], [], look)
  slope(ctx.roof, [f.at(-38.5, 3.8, 13.25), f.at(-38.5, 11, 13.25), f.at(-30, 11, 13.6), f.at(-30, 3.8, 13.6)], ROOF)
  ctx.plaster.box(wall, 3.85, 10.95, 12.9, 13.2, 0, 0.25, WHITE)
  const eave = [f.at(-38.65, -0.85, EAVES), f.at(-38.65, 15.55, EAVES)]
  const ridge = [f.at(-31.5, 4, EAVES + 1.5), f.at(-31.5, 11, EAVES + 1.5)]
  slope(ctx.roof, [eave[0], eave[1], ridge[1], ridge[0]], ROOF)
  slope(ctx.roof, [eave[0], f.at(-31.5, -0.85, EAVES), ridge[0]], ROOF)
  slope(ctx.roof, [eave[1], f.at(-31.5, 15.55, EAVES), ridge[1]], ROOF)
  ctx.colliders.push({ ring: wound(f.ring(-38.2, -33.9, -0.4, 15.1)) })
  // Porch in the corner.
  for (const [s, t] of [[-37.9, 17.9], [-34.2, 17.9]]) block(ctx.metal, f, [s - 0.05, s + 0.05], [t - 0.05, t + 0.05], [foot, 2.9], IRON)
  slope(ctx.roof, [f.at(-38.3, 18.3, 2.85), f.at(-33.9, 18.3, 2.85), f.at(-33.9, 15.1, 3.5), f.at(-38.3, 15.1, 3.5)], ROOF)
  ctx.wood.box(f.north(15.1), -36.6, -35.5, 0.1, 2.3, 0, 0.05, rgb('#5a453a'))
}
