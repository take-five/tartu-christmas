import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { columnAt, face, roomLights } from '../parts/building.js'
import { glass } from '../parts/frames.js'
import { lettering } from '../parts/lettering.js'
import { disc } from '../parts/shapes.js'
import { ARCHIVE, COURT, DOOR, HEAD, LINK, LONG_WING, OLD, WALLS, WHITE_WING, Y } from './plan.js'
import { CREAM, DARK, FRAME, PINK, ROSE, RUST, STONE, TRIM, block, flatRoof, gable, grooves, pilaster, plain, surround, wall } from './parts.js'

// Places along the walls are in metres from the left end. They were measured in the photos.
const PANELS = rgb('#c6c9c9')
const WOOD = rgb('#6b2a1d')
const LAMP = [2.2, 1.6, 0.9]
const at = ([x, z], y) => [x, y, z]
const mix = (a, b, t = 0.5) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
const row = (xs, w, y, h, more) => xs.map((x) => ({ x, w, y, h, ...more }))

const [PLINTH, BAND, FRIEZE] = [23.7, 28.95, 33.2]
/** The old house has a part with a gable at each end of the street front, and five windows between them. */
const PARTS = [[0, 7.2], [22.8, 30]]
const MIDDLE = [8.65, 11.8, 15, 18.2, 21.35]
const AXES = [3.6, ...MIDDLE, 26.4]

export function oldHouse(c) {
  const { ctx, near } = c
  const { street, end, rear, side } = WALLS
  const L = street.length
  const [low, high] = [row(AXES, 1.25, 25.1, 2.35), row(AXES, 1.25, 29.95, 2.15)]
  wall(c, street, [0, L, Y.foot, PLINTH], row(AXES, 1.1, 22.8, 0.6, { light: 0.02 }), STONE)
  wall(c, street, [0, L, PLINTH, BAND], low, PINK)
  wall(c, street, [0, L, BAND, Y.eaves], high, PINK)
  grooves(c, street, 0, L, PLINTH + 0.4, BAND - 0.2)
  low.forEach((o) => surround(c, street, o, { pointed: true }))
  high.forEach((o) => surround(c, street, o, { panel: o.x < 7 || o.x > 23 }))
  block(c, street, 0, L, PLINTH - 0.05, PLINTH + 0.1, 0.12)
  block(c, street, 0, L, BAND - 0.15, BAND + 0.2, 0.24, TRIM, true)
  const strips = [...PARTS.flatMap(([a, b]) => [[a, a + 0.95], [b - 0.95, b]]), ...MIDDLE.slice(1).map((x, i) => [(x + MIDDLE[i]) / 2 - 0.25, (x + MIDDLE[i]) / 2 + 0.25])]
  for (const [a, b] of strips) {
    pilaster(c, street, a, b, PLINTH + 0.1, BAND - 0.15, { blocks: true })
    pilaster(c, street, a, b, BAND + 0.2, FRIEZE, { blocks: b - a > 0.6 })
  }
  block(c, street, 0, L, FRIEZE, FRIEZE + 0.12, 0.12)
  for (let s = 0.25; near && s < L; s += 0.62) block(c, street, s - 0.08, s + 0.08, FRIEZE + 0.12, 34.15, 0.3)
  block(c, street, 0, L, 34.15, Y.eaves + 0.05, 0.5, TRIM, true)
  for (const [a, b] of PARTS) {
    gable(c, street, [a, b], Y.eaves + 0.05, 1.45, 0.42, PINK, 0.22)
    const m = (a + b) / 2
    disc(ctx.plaster, street, { s: m, y: Y.eaves + 0.15, r: 0.62, inner: 0.42, from: 0, to: 180, d: 0.4, colour: TRIM })
    disc(ctx.metal, street, { s: m, y: Y.eaves + 0.15, r: 0.42, from: 0, to: 180, d: 0.39, colour: DARK })
  }
  for (const s of near ? [7.35, 22.65] : []) ctx.metal.box(street, s - 0.06, s + 0.06, 22.9, 34.3, 0.16, 0.28, [0.4, 0.42, 0.44])

  // The end wall has nine windows with old photos of people in them. Nobody can look in.
  const W = end.length
  wall(c, end, [0, W, Y.foot, Y.eaves], [24.6, 28, 31.3].flatMap((y) => row([4.1, 6.5, 8.8], 1.05, y, 1.7, { light: 0.05 })), PINK)
  block(c, end, 0, W, Y.foot, 23.9, 0.05, CREAM)
  const triangle = (w) => ctx.plaster.poly([w.at(0, Y.eaves), w.at(w.length, Y.eaves), w.at(w.length / 2, Y.ridge)], [w.n[0], 0, w.n[1]], PINK)
  triangle(end)
  plain(c, side, Y.foot, Y.eaves, PINK)
  triangle(side)
  if (near) disc(ctx.metal, side, { s: side.length - 4.6, y: 34.9, r: 0.35, d: 0.02, colour: DARK, parts: 12 })

  const R = rear.length
  wall(c, rear, [0, R, Y.foot, Y.eaves], [...row([2.2, 5.2, 8.2, 11.2, 14.2, 17], 1.2, 25.3, 2.2), ...row([2.2, 5.2, 8.2, 11.2, 14.2, 17], 1.2, 29.7, 2.1), ...row([2.2, 5.2, 8.2, 11.2, 14.2, 17], 0.7, 33.1, 0.6, { light: 0.02, panes: 'pair' })], PINK)
  block(c, rear, 0, R, Y.foot, 24, 0.06, CREAM)
  block(c, rear, 0, R, 34.2, Y.eaves, 0.35, TRIM, true)
  ctx.plaster.poly([at(OLD[3], Y.court - 0.2), at(OLD[4], Y.court - 0.2), at(OLD[4], Y.eaves), at(OLD[3], Y.eaves)], [-street.n[0], 0, -street.n[1]], PINK)

  const [ridgeEnd, ridgeSide] = [mix(OLD[1], OLD[2]), mix(OLD[0], OLD[4])]
  const slope = (a, b, p, q, n) => ctx.snow.poly([at(a, Y.eaves), at(b, Y.eaves), at(q, Y.ridge), at(p, Y.ridge)], [n[0] * 0.36, 0.93, n[1] * 0.36], SNOW)
  slope(OLD[0], OLD[1], ridgeSide, ridgeEnd, street.n)
  slope(OLD[4], OLD[2], ridgeSide, ridgeEnd, street.n.map((v) => -v))
  // The small gables have roofs that run back into the large one.
  for (const [a, b] of PARTS) for (const [s, sign] of [[a, -1], [b, 1]]) {
    ctx.snow.poly([street.at(s, Y.eaves + 0.05), street.at((a + b) / 2, 36.1), street.at((a + b) / 2, 36.1, -3.9)], [street.r[0] * sign * 0.37, 0.93, street.r[1] * sign * 0.37], SNOW)
  }
  for (const [s, d, top] of [[4.5, -8, 39.4], [9.5, -4.2, 38.2], [14.2, -7.2, 39.3], [20, -5, 38.4], [11, -12.5, 38.8], [22, -12, 38.8]]) {
    ctx.brick.box(street, s - 0.6, s + 0.6, 35, top, d - 0.4, d + 0.4, [0.75, 0.75, 0.75], { back: true, topColour: SNOW })
  }
}

export function whiteWing(c) {
  const { ctx, near } = c
  const w = WALLS.white
  const L = w.length
  const below = [1.7, 4.5, 7.3, 10.1, 12.9, 15.7, 18.5]
  const windows = [...row(below, 1.65, 25.2, 2.5), ...row([...below, DOOR], 1.5, 29.35, 1.6, { panes: 'pair' })]
  wall(c, w, [0, L, Y.foot, Y.white], windows, CREAM, { lit: 0.7 })
  block(c, w, 0, L, Y.foot, 24.05, 0.08, STONE, true)
  for (const { x, w: width, y, h } of near ? windows : []) {
    const [a, b] = [x - width / 2, x + width / 2]
    for (const box of [[a - 0.14, a, y - 0.12, y + h + 0.14], [b, b + 0.14, y - 0.12, y + h + 0.14], [a, b, y + h, y + h + 0.14], [a, b, y - 0.12, y]]) block(c, w, ...box, 0.05, FRAME)
  }
  block(c, w, 0, L, 32.05, Y.white + 0.03, 0.35, CREAM, true)
  if (near) ctx.metal.box(w, 17.05, 17.17, 24, 32, 0, 0.12, [0.4, 0.42, 0.44])

  // The door is up four steps, and a flat roof on one post covers it.
  const floor = 23.9
  ctx.wood.box(w, DOOR - 0.95, DOOR + 0.95, floor, 27.5, 0, 0.09, WOOD)
  glass(ctx, w, DOOR - 0.8, DOOR + 0.8, 26.65, 27.35, 0.99, 0.9, 0.1)
  for (const s of [-0.42, 0.42]) glass(ctx, w, DOOR + s - 0.3, DOOR + s + 0.3, floor + 0.5, 26.4, 0.99, 0.75, 0.1)
  ctx.plaster.box(w, DOOR - 1.6, L, Y.foot, floor, 0, 1.7, STONE, { topColour: [0.35, 0.35, 0.36] })
  for (const k of near ? [1, 2, 3] : []) ctx.plaster.box(w, DOOR - 1.6, L, Y.foot, floor - k * 0.27, 1.7 + (k - 1) * 0.33, 1.7 + k * 0.33, STONE, { topColour: [0.5, 0.51, 0.54] })
  ctx.plaster.box(w, DOOR - 1.7, L, 28.2, 28.6, 0, 2.7, TRIM, { topColour: SNOW })
  ctx.plaster.box(w, DOOR - 1.45, DOOR - 1.2, Y.foot, 28.2, 2.2, 2.45, TRIM, { back: true })
  for (const s of near ? [DOOR - 1.35, DOOR + 1.35] : []) ctx.glow.box(w, s - 0.09, s + 0.09, 25.6, 25.85, 0.05, 0.25, LAMP)
  c.lamp(w, DOOR, 1.2, 22, 9, 26.8)

  if (near) {
    ctx.metal.box(w, 18.7, 19.65, 24.4, 24.85, 0.08, 0.11, WOOD)
    lettering(ctx.paint, w, 'EESTI', { s: 19.17, y: 24.67, height: 0.1, d: 0.11, depth: 0.01, colour: TRIM, sides: false })
    lettering(ctx.paint, w, 'KIRJANDUSMUUSEUM', { s: 19.17, y: 24.5, height: 0.08, width: 0.8, d: 0.11, depth: 0.01, colour: TRIM, sides: false })
  }
  // A low bed for plants beside the steps.
  ctx.plaster.box(w, 8.8, DOOR - 1.7, Y.foot, 23.65, 0.3, 2.5, CREAM, { topColour: SNOW })
  const corner = (s, d) => { const [x, , z] = w.at(s, 0, d); return [x, z] }
  ctx.colliders.push({ ring: [corner(8.8, 0), corner(8.8, 2.5), corner(DOOR - 1.7, 2.5), corner(DOOR - 1.7, 0)] })
  const [px, , pz] = w.at(DOOR - 1.32, 0, 2.33)
  ctx.colliders.push({ x: px, z: pz, r: 0.18 })

  const [r0, r1] = [mix(WHITE_WING[0], WHITE_WING[3]), mix(WHITE_WING[1], WHITE_WING[2])]
  ctx.snow.poly([at(WHITE_WING[0], Y.white), at(WHITE_WING[1], Y.white), at(r1, Y.whiteRidge), at(r0, Y.whiteRidge)], [w.n[0] * 0.38, 0.92, w.n[1] * 0.38], SNOW)
  ctx.snow.poly([at(WHITE_WING[3], Y.white), at(WHITE_WING[2], Y.white), at(r1, Y.whiteRidge), at(r0, Y.whiteRidge)], [-w.n[0] * 0.38, 0.92, -w.n[1] * 0.38], SNOW)
  ctx.plaster.poly([at(WHITE_WING[2], Y.court - 0.2), at(WHITE_WING[3], Y.court - 0.2), at(WHITE_WING[3], Y.white), at(WHITE_WING[2], Y.white)], [-w.n[0], 0, -w.n[1]], CREAM)
}

/** The gable of the long wing on the street. A small wall is left between it and the white wing. */
export function head(c) {
  const { ctx } = c
  const { head: w, headSide, headRear, headBack } = WALLS
  const windows = row([w.length / 2], 1.3, 0, 1.9).flatMap((o) => [24.9, 28.9, 32].map((y, i) => ({ ...o, y, h: i === 2 ? 1.4 : 1.9 })))
  wall(c, w, [0, w.length, Y.foot, Y.head], windows, ROSE)
  grooves(c, w, 0, w.length, 23.7, 28.4)
  block(c, w, 0, w.length, 28.4, 28.65, 0.15, TRIM, true)
  block(c, w, 0, w.length, Y.head - 0.35, Y.head, 0.35, TRIM, true)
  gable(c, w, [0, w.length], Y.head, Y.headRidge - Y.head, 0.3, ROSE, 0.2)
  wall(c, headSide, [0, headSide.length, Y.foot, Y.head], [...row([4, 8], 1.2, 25.2, 1.9), ...row([4, 8], 1.2, 29.2, 1.8)], ROSE)
  plain(c, headRear, Y.foot, Y.head, ROSE)
  plain(c, headBack, Y.foot, Y.head, ROSE)
  ctx.plaster.poly([headBack.at(0, Y.head), headBack.at(headBack.length, Y.head), headBack.at(headBack.length / 2, Y.headRidge)], [headBack.n[0], 0, headBack.n[1]], ROSE)
  const [r0, r1] = [mix(HEAD[0], HEAD[1]), mix(HEAD[3], HEAD[2])]
  for (const [a, b, { n }] of [[HEAD[0], HEAD[3], headSide], [HEAD[1], HEAD[2], headRear]]) {
    ctx.snow.poly([at(a, Y.head), at(b, Y.head), at(r1, Y.headRidge), at(r0, Y.headRidge)], [n[0] * 0.33, 0.94, n[1] * 0.33], SNOW)
  }
}

/** The long wing: pilasters in two colours, and a steep red roof with a window between every two of its panels. */
export function longWing(c) {
  const { ctx, near } = c
  const { long: w, longEnd } = WALLS
  const L = w.length
  const [EAVE, STEP] = [32.5, 2.98]
  const axes = Array.from({ length: 13 }, (_, k) => 2.35 + k * STEP)
  const MAIN = axes[6]
  const doors = [axes[0], axes[1], axes[2], axes[11]]
  const ground = axes.filter((x) => x !== MAIN).map((x) => (doors.includes(x) ? { x, w: 1.3, y: 22.15, h: 2.15, solid: x > 20 ? WOOD : DARK } : { x, w: 1.25, y: 22.75, h: 1.35 }))
  const first = axes.map((x) => (x === MAIN ? { x, w: 1.35, y: 25.1, h: 2.9, light: 0.8 } : { x, w: 1.25, y: 25.95, h: 1.8 }))
  wall(c, w, [0, L, Y.foot, 24.6], ground, ROSE, { panes: 'pair' })
  wall(c, w, [0, L, 24.6, 29], first, ROSE, { panes: 'pair' })
  wall(c, w, [0, L, 29, EAVE], row(axes, 1.25, 29.35, 1.75), ROSE, { panes: 'pair' })
  block(c, w, 0, L, Y.foot, 22.45, 0.04, STONE)
  for (let k = 0; k <= 13; k++) {
    const x = 0.86 + k * STEP
    const wide = k === 0 || k === 13 ? 0.6 : 0.62
    if (x < 15.5 || x > 25) ctx.plaster.box(w, x - wide, x + wide, Y.foot, 29, 0, near ? 0.16 : 0.03, ROSE)
    for (const s of near ? [-0.36, 0.36] : [0]) block(c, w, x + s - (near ? 0.28 : 0.6), x + s + (near ? 0.28 : 0.6), 29.1, EAVE - 0.4, near ? 0.16 : 0.03)
  }
  grooves(c, w, 15.6, 24.9, 22.6, 28.7, 0.42)
  block(c, w, 0, L, 28.95, 29.1, 0.2, TRIM, true)
  block(c, w, 0, L, EAVE - 0.4, EAVE, 0.4, TRIM, true)

  // The main door is one floor up, behind a flight of stairs along the wall.
  ctx.wood.box(w, MAIN - 0.65, MAIN + 0.65, 24.9, 26.1, 0, 0.05, WOOD)
  const [from, to, landing, out] = [MAIN - 6.2, MAIN + 0.95, MAIN - 0.95, 1.9]
  const under = [[from, Y.foot], [to, Y.foot], [to, 25.8], [landing, 25.8], [from, 22.9]]
  for (const [d, sign] of [[out, 1], [out - 0.18, -1]]) ctx.plaster.concave(under.map(([s, y]) => w.at(s, y, d)), [w.n[0] * sign, 0, w.n[1] * sign], CREAM)
  ctx.snow.poly([w.at(from, 22.9, out - 0.18), w.at(landing, 25.8, out - 0.18), w.at(landing, 25.8, out), w.at(from, 22.9, out)], [0, 1, 0], SNOW)
  ctx.snow.poly([w.at(landing, 25.8, out - 0.18), w.at(to, 25.8, out - 0.18), w.at(to, 25.8, out), w.at(landing, 25.8, out)], [0, 1, 0], SNOW)
  ctx.plaster.box(w, to - 0.18, to, Y.foot, 25.8, 0, out - 0.18, CREAM, { topColour: SNOW })
  ctx.plaster.box(w, landing, to - 0.18, Y.foot, 24.9, 0, out - 0.18, STONE)
  const steps = near ? 16 : 4
  for (let k = 0; k < steps; k++) {
    const [a, b] = [from + ((landing - from) * k) / steps, from + ((landing - from) * (k + 1)) / steps]
    ctx.plaster.box(w, a, b, Y.foot, 22.1 + (2.8 * (k + 1)) / steps, 0, out - 0.18, STONE)
  }
  const corner = (s, d) => { const [x, , z] = w.at(s, 0, d); return [x, z] }
  ctx.colliders.push({ ring: [corner(from, 0), corner(from, out), corner(to, out), corner(to, 0)] })

  for (const x of doors) {
    block(c, w, x - 1, x + 1, 24.45, 24.62, 0.9, TRIM, true)
    ctx.glow.box(w, x - 0.12, x + 0.12, 24.36, 24.44, 0.3, 0.5, LAMP)
    c.lamp(w, x, 1.1, 7, 6, 24.2)
  }
  c.lamp(w, MAIN, 1.2, 14, 8, 27.6)

  // Red sheet metal leans back over the wall. The windows stand upright between the panels.
  const TOP = 35.5
  ctx.metal.poly([w.at(0, EAVE, -0.75), w.at(L, EAVE, -0.75), w.at(L, TOP, -0.75), w.at(0, TOP, -0.75)], [w.n[0], 0, w.n[1]], RUST)
  for (const { x, seed, level } of roomLights(13, { random: c.random, lit: 0.5, run: 1 }).map((r, k) => ({ ...r, x: axes[k] }))) glass(ctx, w, x - 0.6, x + 0.6, EAVE + 0.45, EAVE + 2, seed, level, -0.72)
  for (let k = 0; k <= 13; k++) {
    const x = 0.86 + k * STEP
    const [a, b] = [Math.max(0, x - 0.85), Math.min(L, x + 0.85)]
    const [foot, top] = [-0.05, -0.6]
    ctx.metal.poly([w.at(a, EAVE, foot), w.at(b, EAVE, foot), w.at(b, TOP + 0.1, top), w.at(a, TOP + 0.1, top)], [w.n[0] * 0.98, 0.18, w.n[1] * 0.98], RUST)
    for (const [s, sign] of [[a, -1], [b, 1]]) ctx.metal.poly([w.at(s, EAVE, foot), w.at(s, TOP + 0.1, top), w.at(s, TOP + 0.1, -0.75), w.at(s, EAVE, -0.75)], [w.r[0] * sign, 0, w.r[1] * sign], RUST)
    ctx.snow.poly([w.at(a, TOP + 0.1, top), w.at(b, TOP + 0.1, top), w.at(b, TOP + 0.1, -1.2), w.at(a, TOP + 0.1, -1.2)], [0, 1, 0], SNOW)
  }
  ctx.snow.concave(LONG_WING.map((p) => at(p, TOP - 0.05)), [0, 1, 0], SNOW)
  const back = LONG_WING[3]
  ctx.plaster.poly([at(LONG_WING[2], Y.court - 0.2), at(back, Y.court - 0.2), at(back, TOP), at(LONG_WING[2], TOP)], [-w.n[0], 0, -w.n[1]], ROSE)
  // No photo shows this end up close, and its windows are a guess.
  wall(c, longEnd, [0, longEnd.length, Y.foot, EAVE], [25.95, 29.35].flatMap((y) => row([longEnd.length / 2], 1.25, y, 1.8)), ROSE, { panes: 'pair' })
  face(ctx.metal, longEnd, 0, longEnd.length, EAVE, TOP, RUST)
  plain(c, WALLS.gap, Y.foot, TOP, ROSE)
}

/** Pale panels with narrow strips of glass between some of them, as on the photo of the yard. */
function panels(c, w, x0, x1, y0, y1) {
  if (!c.near) return
  for (let y = y0 + 2.95; y < y1 - 0.5; y += 2.95) c.ctx.metal.box(w, x0, x1, y - 0.03, y + 0.03, 0, 0.03, [0.5, 0.52, 0.53])
  for (let x = x0 + 0.95; x < x1 - 0.3; x += 0.95) face(c.ctx.metal, w, x - 0.015, x + 0.015, y0, y1, [0.42, 0.44, 0.45], 0.01)
  let storey = 0
  for (let y = y0; y < y1 - 2; y += 2.95, storey++) for (let x = x0 + 2 + storey * 1.7; x < x1 - 1; x += 5.1) face(c.ctx.glow, w, x - 0.09, x + 0.09, y + 0.2, Math.min(y1, y + 2.8), [0.07, 0.085, 0.085], 0.02)
}

export function archive(c) {
  const { ctx } = c
  flatRoof(c, ARCHIVE, Y.archive, [Y.foot, Y.foot, 28.8, Y.court - 0.2, Y.court - 0.2, 32.9, Y.foot], PANELS)
  for (const w of [WALLS.archiveYard, WALLS.archiveSouth]) {
    block(c, w, 0, w.length, Y.foot, 24.2, 0.05, DARK)
    panels(c, w, 0, w.length, 24.2, Y.archive - 0.15)
  }
  plain(c, WALLS.archiveEast, Y.foot, 28.8, PANELS)
  ctx.metal.box(WALLS.archiveSouth, 8, 9, 32, 33, 0, 0.1, DARK)

  flatRoof(c, LINK, Y.link, [Y.foot, null, null, null, Y.court - 0.2, null], PANELS)
  const w = WALLS.link
  const [end, L] = [11.5, w.length]
  block(c, w, 0, L, Y.foot, 24.3, 0.05, DARK)
  const [columns, rows] = [[0.3, 2.9, 5.6, 8.3, 11.4], 9]
  const height = (Y.link - 0.2 - 24.4) / rows
  for (let r = 0; r < rows; r++) roomLights(4, { random: c.random, lit: 0.9, levels: [0.35, 0.6], run: 4, drapes: false, shelves: false }).forEach(({ seed, level }, k) => glass(ctx, w, columns[k], columns[k + 1], 24.4 + r * height, 24.4 + (r + 1) * height, seed, level, 0.03))
  if (c.near) {
    for (const s of columns) ctx.metal.box(w, s - 0.04, s + 0.04, 24.4, Y.link - 0.2, 0.03, 0.12, [0.45, 0.47, 0.48])
    for (let r = 0; r <= rows; r++) ctx.metal.box(w, 0.3, 11.4, 24.38 + r * height, 24.44 + r * height, 0.03, 0.1, [0.45, 0.47, 0.48])
  }
  panels(c, w, end + 0.1, L, 24.3, Y.link - 0.15)
  ctx.metal.box(w, 13.75, 15.75, 24.3, 32, 0, 0.06, DARK)
  for (const y of [28.1, 30.8]) glass(ctx, w, 13.95, 15.6, y, y + 1.05, 0.99, 0.4, 0.08)
  ctx.metal.box(w, 13.95, 15.6, 24.35, 26.6, 0.06, 0.09, [0.08, 0.085, 0.09])
  for (const s of [13, 16.7, 19]) ctx.glow.box(w, s - 0.12, s + 0.12, 29.85, 29.95, 0.3, 0.55, LAMP)
  c.lamp(w, 14.8, 2, 14, 9, 28)
  c.lamp(w, 5, 2, 10, 8, 26)
}

/** The low roof between the wings with its three skylights. */
export function court(c) {
  c.ctx.snow.concave(COURT.map((p) => at(p, Y.court)), [0, 1, 0], SNOW)
  for (const [a, b, p, q] of [[[-278.3, 688.6], [-274.9, 692.7], [-271.8, 690.2], [-275.2, 686]], [[-272.8, 684], [-269.4, 688.2], [-267, 686.1], [-270.4, 682]], [[-269, 680.9], [-265.6, 685], [-264.2, 683.8], [-267.5, 679.7]]]) {
    const [low, high] = [Y.court - 0.1, 32.1]
    c.ctx.snow.poly([at(a, high), at(b, high), at(p, 30.2), at(q, 30.2)], [0.5, 0.8, -0.35], SNOW)
    const ring = [[a, high], [b, high], [p, 30.2], [q, 30.2]]
    const m = mix(a, p)
    ring.forEach(([v, y], i) => {
      const [u, h] = ring[(i + 1) % 4]
      const out = [(v[0] + u[0]) / 2 - m[0], (v[1] + u[1]) / 2 - m[1]]
      const l = Math.hypot(...out)
      c.ctx.plaster.poly([at(v, low), at(u, low), at(u, h), at(v, y)], [out[0] / l, 0, out[1] / l], PANELS)
    })
  }
}
/** One lamp of the yard on a tall post. */
export function yardLamp({ ctx, ground }) {
  const [x, , z] = WALLS.link.at(2.7, 0, 4.5)
  const y = ground(x, z)
  columnAt(ctx.metal, [x, y - 0.2, z], y + 6.4, 0.07, DARK, 8)
  const w = { ...WALLS.link, at: (s, h, d = 0) => WALLS.link.at(2.7 + s, h, 4.5 + d) }
  ctx.metal.box(w, -1, 1, y + 6.4, y + 6.5, -0.15, 0.15, DARK, { back: true, topColour: SNOW })
  for (const s of [-0.75, 0.75]) ctx.glow.box(w, s - 0.2, s + 0.2, y + 6.36, y + 6.4, -0.1, 0.1, LAMP, { back: true })
  ctx.field.add(x, y + 5.6, z, '#ffd9a0', 30, 13)
  ctx.colliders.push({ x, z, r: 0.12 })
}
