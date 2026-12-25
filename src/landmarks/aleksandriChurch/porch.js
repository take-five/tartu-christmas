import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { inset } from '../masonry.js'
import { streetPlate } from '../parts/streetPlate.js'
import { arc, pierced } from '../parts/pierced.js'
import { bar } from '../parts/span.js'
import { ARMS, BASE, FLOOR, FOOT, MIDDLE, NORTH_EDGE, PORCH, SOUTH_EDGE, STAIRS, heightAt } from './plan.js'
import { IRON, LIGHT, STEP, STONE, WHITE, ZINC, arched, frieze, pipe, plaster, slab, turned, wallOf } from './parts.js'

const BOARDS = rgb('#4a463f')
const DOOR = rgb('#3b2a20')
const SHADE = rgb('#a39a88')
const RED = rgb('#7a3a28')
const SAND = rgb('#b8957c')
const GREEN = rgb('#4f9a8a')
const { x0, x1, z0, z1, eave, ridge, wall: THICK, back, ceiling } = PORCH
/** Below this the arches of the corners rest on the round pillars. */
const CAPITAL = 17.95
const SILL = 14.95

/** Runs a part on the north side and, mirrored, on the south side. `at` gives z for a distance from the middle. */
const bothSides = (draw) => [-1, 1].forEach((k) => draw(k, (d) => MIDDLE + k * d, (a, b) => (k < 0 ? wallOf(b, a) : wallOf(a, b))))
const HALF = (z1 - z0) / 2

/** The front has a wide arch between two narrow ones. */
function front({ ctx, near }) {
  const w = wallOf([x0, z0], [x0, z1])
  const L = w.length
  const parts = near ? 10 : 5
  const [left, right] = [arc(1.1, 2.9, 18.5, parts).reverse(), arc(L - 2.9, L - 1.1, 18.5, parts).reverse()]
  const outline = [[0, FOOT], [L, FOOT], [L, SILL], [L - 2.9, SILL], ...right, [L - 1.1, CAPITAL], [L, CAPITAL], [L, eave], [0, eave], [0, CAPITAL], [1.1, CAPITAL], ...left, [2.9, SILL], [0, SILL]]
  const hole = [[L / 2 - 1.35, 15.4], [L / 2 + 1.35, 15.4], ...arc(L / 2 - 1.35, L / 2 + 1.35, 18.35, parts)]
  pierced(ctx.plaster, w, outline, WHITE, {
    holes: [hole], thick: THICK, inner: SHADE,
    reveals: [[[1.1, CAPITAL], ...left, [2.9, SILL]], [[L - 2.9, SILL], ...right, [L - 1.1, CAPITAL]]],
  })
  for (const [a, b] of [[0, 2.9], [L - 2.9, L]]) ctx.snow.poly([w.at(a, SILL), w.at(b, SILL), w.at(b, SILL, -THICK), w.at(a, SILL, -THICK)], [0, 1, 0], SNOW)
  for (const [a, b] of [[0, 1.1], [L - 1.1, L]]) ctx.plaster.poly([w.at(a, CAPITAL), w.at(b, CAPITAL), w.at(b, CAPITAL, -THICK), w.at(a, CAPITAL, -THICK)], [0, -1, 0], SHADE)
  // Piers with tin caps, and the pipes in front of them.
  for (const u of [3.45, L - 3.45]) {
    ctx.plaster.box(w, u - 0.42, u + 0.42, FOOT, 17.2, 0, 0.3, STONE)
    slab(ctx.metal, [w.at(u - 0.44, 17.2, 0.32), w.at(u + 0.44, 17.2, 0.32), w.at(u + 0.44, 17.7, 0), w.at(u - 0.44, 17.7, 0)], ZINC)
  }
  return w
}

/** The side of the porch: a tall arch above the stairs, and two windows of the church behind it. */
function side(c, k, wall) {
  const { ctx, near } = c
  const w = wall([x0, k < 0 ? z0 : z1], [x1, k < 0 ? z0 : z1])
  // Distances from the street. The left end for a visitor is at the street only on the south side.
  const u = (x) => (k < 0 ? w.length - (x - x0) : x - x0)
  const [a, b] = [u(342.95), u(346.1)].sort((p, q) => p - q)
  const curve = arc(a, b, 18.25, near ? 12 : 6).reverse()
  const street = k < 0 ? w.length : 0
  const [low, high] = [[u(x1), FOOT], [u(346.1), FOOT]]
  const fromChurch = k < 0 ? curve : [...curve].reverse()
  // From the church to the street and back along the top.
  const outline = [low, high, ...fromChurch, [u(342.95), CAPITAL], [street, CAPITAL], [street, eave], [u(x1), eave]]
  pierced(ctx.plaster, w, outline, WHITE, { thick: THICK, inner: SHADE, reveals: [[high, ...fromChurch, [u(342.95), CAPITAL]]] })
  for (const x of [347.9, 349.9]) {
    arched(c, w, u(x), 15.05, 0.8, 2.3)
    if (near) ctx.plaster.box(w, u(x) - 0.65, u(x) + 0.65, 14.9, 15.02, 0, 0.18, LIGHT, { topColour: SNOW })
  }
  pipe(c, w, u(347.05), 14.6, 21.9)
  frieze(c, w, 0, w.length, eave)
  plaster(c, w, Math.min(u(x1), u(347)), Math.max(u(x1), u(347)), FOOT, 14.55, STONE, 0.06)
}

/** Pillar in the form of a jug, as in old Russian porches. */
const jug = ({ ctx, near }, at) => turned(ctx.plaster, at, [[0.62, SILL - 0.02], [0.62, 15.12], [0.5, 15.2], [0.66, 15.42], [0.75, 15.85], [0.68, 16.3], [0.42, 16.85], [0.34, 17.25], [0.38, 17.5], [0.56, 17.58], [0.56, CAPITAL]], near ? 16 : 8, WHITE)

/** Stairs from the yard to the hall, with a stepped block of stone on each side. */
function stairs(c, k) {
  const { ctx, near } = c
  const edge = k < 0 ? NORTH_EDGE : SOUTH_EDGE
  const { run, steps, x0: a, x1: b } = STAIRS
  const f = wallOf(...(k < 0 ? [[b, edge], [a, edge]] : [[a, edge], [b, edge]]))
  const [rise, tread, L] = [(FLOOR - BASE) / steps, run / steps, f.length]
  if (near) {
    for (let i = 0; i < steps; i++) {
      const [y, d] = [FLOOR - i * rise, i * tread]
      ctx.plaster.box(f, -0.02, L + 0.02, y - rise, y, d - (i ? tread : 0), d, STEP, { bottom: false })
    }
  } else slab(ctx.plaster, [f.at(0, FLOOR), f.at(L, FLOOR), f.at(L, BASE, run), f.at(0, BASE, run)], STEP)
  for (const [p, q, top] of [[x0 - 0.05, a, SILL], [b - 0.04, 347.05, 14.3]]) {
    const w = wallOf(...(k < 0 ? [[q, edge], [p, edge]] : [[p, edge], [q, edge]]))
    const flat = p < x0 ? 1.1 : 0.36
    // Each part has a level top or a slope of tin: [from, to, height at its start, height at its end].
    for (const [d0, d1, y0, y1] of [[-0.02, flat, top, top], [flat, flat + 1.2, 13.9, 13.3], [flat + 1.2, 3.7, 12.75, 12.2]]) {
      ctx.plaster.poly([w.at(0, FOOT, d1), w.at(w.length, FOOT, d1), w.at(w.length, y1, d1), w.at(0, y1, d1)], [w.n[0], 0, w.n[1]], STONE)
      for (const [u, way] of [[0, -1], [w.length, 1]]) ctx.plaster.poly([w.at(u, FOOT, d0), w.at(u, FOOT, d1), w.at(u, y1, d1), w.at(u, y0, d0)], [w.r[0] * way, 0, w.r[1] * way], STONE)
      slab(y0 === y1 ? ctx.snow : ctx.metal, [w.at(0, y0, d0), w.at(w.length, y0, d0), w.at(w.length, y1, d1), w.at(0, y1, d1)], y0 === y1 ? SNOW : ZINC)
    }
    const spot = (u, d) => { const [x, , z] = w.at(u, 0, d); return [x, z] }
    ctx.colliders.push({ ring: [spot(0, -0.6), spot(w.length, -0.6), spot(w.length, 3.7), spot(0, 3.7)] })
  }
  for (const u of [0.12, L - 0.12]) {
    bar(ctx.metal, f.at(u, FLOOR + 0.95, 0.1), f.at(u, BASE + 0.95, run - 0.1), 0.03, DOOR)
    if (near) for (let i = 0; i <= 10; i++) {
      const t = i / 10
      bar(ctx.metal, f.at(u, FLOOR + (BASE - FLOOR) * t + 0.02, 0.1 + (run - 0.2) * t), f.at(u, FLOOR + (BASE - FLOOR) * t + 0.95, 0.1 + (run - 0.2) * t), 0.014, IRON)
    }
  }
}

/** The open hall with the main door in its back wall. */
function hall(c) {
  const { ctx, near } = c
  const up = [0, 1, 0]
  const plate = (y, n, colour, a, b) => ctx.plaster.poly([[x0 + THICK, a], [back, a], [back, b], [x0 + THICK, b]].map(([x, z]) => [x, y, z]), n, colour)
  plate(FLOOR, up, STEP, NORTH_EDGE, SOUTH_EDGE)
  plate(ceiling, [0, -1, 0], SHADE, z0 + THICK, z1 - THICK)
  const w = wallOf([back, z0 + THICK], [back, z1 - THICK])
  plaster(c, w, 0, w.length, FLOOR, ceiling, SHADE)
  const m = w.length / 2
  inset(ctx, w.raw, { s: m, y: FLOOR, w: 1.7, h: 2.9, kind: 'round' }, { fill: DOOR, builder: ctx.wood, rim: LIGHT, width: 0.3, depth: 0.12, near })
  if (near) {
    ctx.wood.box(w, m - 0.03, m + 0.03, FLOOR, FLOOR + 3.6, 0.03, 0.07, IRON)
    for (const e of [-0.44, 0.44]) for (const [a, b] of [[0.2, 1], [1.2, 2.6]]) ctx.wood.box(w, m + e - 0.27, m + e + 0.27, FLOOR + a, FLOOR + b, 0.03, 0.06, rgb('#4b372a'))
  }
  // Two arches across the hall stand behind the piers of the front.
  for (const e of [-1, 1]) {
    const z = MIDDLE + e * 1.95
    const f = wallOf(...(e > 0 ? [[x0 + THICK, z], [back, z]] : [[back, z], [x0 + THICK, z]]))
    const [L, a, b] = [f.length, 0.45, f.length - 0.45]
    const curve = arc(a, b, 17.7, near ? 10 : 5).reverse()
    pierced(ctx.plaster, f, [[0, FLOOR], [a, FLOOR], ...curve, [b, FLOOR], [L, FLOOR], [L, ceiling], [0, ceiling]], SHADE, { thick: 0.45, reveals: [[[a, FLOOR], ...curve, [b, FLOOR]]] })
  }
  const [x, z] = [344.4, MIDDLE]
  ctx.field.add(x, 18.6, z, '#ffd3a0', 8, 7)
  ctx.metal.box(w, m - 0.02, m + 0.02, 18.9, ceiling, back - x - 0.02, back - x + 0.02, IRON, { back: true })
  ctx.glow.box(w, m - 0.12, m + 0.12, 18.55, 18.9, back - x - 0.12, back - x + 0.12, [2.2, 1.6, 0.9], { back: true })
}

/** Gables with round tops stand on the roof, the large one above the front and a small one above each stair. */
function gables(c, frontWall) {
  const { ctx, near } = c
  const parts = near ? 12 : 6
  const barrel = (w, m, half, low, spring, top, deep, window) => {
    const curve = Array.from({ length: parts + 1 }, (_, i) => {
      const a = (i / parts) * Math.PI
      return [m + Math.cos(a) * half, spring + Math.sin(a) * (top - spring)]
    })
    const line = [[m + half, low], ...curve, [m - half, low]]
    pierced(ctx.plaster, w, line, WHITE, { d: 0.02 })
    line.slice(1).forEach((q, i) => {
      const p = line[i]
      const [e, g] = [near ? 0.14 : 0.02, -deep]
      const upright = Math.abs(p[0] - q[0]) < 1e-6
      const points = [w.at(...p, upright ? 0.02 : e), w.at(...q, upright ? 0.02 : e), w.at(...q, g), w.at(...p, g)]
      if (upright) {
        const way = p[0] > m ? 1 : -1
        ctx.plaster.poly(points, [w.r[0] * way, 0, w.r[1] * way], WHITE)
      } else slab(ctx.roof, points, ZINC)
    })
    const [y, wide, h] = window
    arched(c, ahead(w, 0.02), m, y, wide, h, { boards: BOARDS, edge: 0.3 })
  }
  barrel(frontWall, frontWall.length / 2, 2.45, eave - 0.9, 24.6, 27.3, 5, [22.05, 2.5, 2.1])
  bothSides((k, at, wall) => {
    const w = wall([x0, at(HALF - 1.1)], [x1, at(HALF - 1.1)])
    barrel(w, k < 0 ? w.length - 3 : 3, 1.6, eave, 24.4, 26.3, 4.2, [22.6, 1.7, 1.5])
  })
}
const ahead = (w, depth) => ({ ...w, at: (s, y, d = 0) => w.at(s, y, d + depth), raw: { ...w.raw, at: (s, y, d = 0) => w.raw.at(s, y, d + depth) } })

function roof({ ctx }) {
  const T = eave + 0.06
  for (const z of [z0 - 0.2, z1 + 0.2]) slab(ctx.roof, [[x0 - 0.2, T, z], [x1, T, z], [x1, ridge, MIDDLE], [x0 + 3.2, ridge, MIDDLE]], ZINC)
  slab(ctx.roof, [[x0 - 0.2, T, z0 - 0.2], [x0 - 0.2, T, z1 + 0.2], [x0 + 3.2, ridge, MIDDLE]], ZINC)
}

/** The door to the cellar, below a bent roof of tin. */
function cellarDoor({ ctx, near }, w) {
  const m = w.length / 2 - 0.2
  ctx.wood.box(w, m - 0.6, m + 0.6, FOOT, 13.7, 0, 0.05, DOOR)
  for (const u of [m - 0.85, m + 0.85]) ctx.wood.box(w, u - 0.05, u + 0.05, FOOT, 13.75, 0.9, 1, SHADE, { back: true })
  const n = near ? 6 : 2
  const at = (i, y = 0) => [m - 1.1 + (2.2 * i) / n, 13.75 + Math.sin((i / n) * Math.PI) * 0.45 + y]
  for (let i = 0; i < n; i++) {
    slab(ctx.snow, [w.at(...at(i), 0), w.at(...at(i + 1), 0), w.at(...at(i + 1), 1.15), w.at(...at(i), 1.15)], ZINC)
    ctx.metal.poly([w.at(...at(i), 1.15), w.at(...at(i + 1), 1.15), w.at(...at(i + 1), 0), w.at(...at(i), 0)], [0, -1, 0], IRON)
    ctx.metal.poly([w.at(...at(i, -0.12), 1.15), w.at(...at(i + 1, -0.12), 1.15), w.at(...at(i + 1), 1.15), w.at(...at(i), 1.15)], [w.n[0], 0, w.n[1]], ZINC)
  }
}

/** The wooden porch in the north corner, which is the door of every day. Its gable looks to the north. */
function redPorch(c) {
  const { ctx, near } = c
  const [a, b, front_, back_] = [349.1, 351.8, 1750.4, z0 - 0.02]
  const [EAVE, TOP, m] = [14.2, 15.7, (b - a) / 2]
  const f = wallOf([b, front_], [a, front_])
  const side_ = wallOf([a, front_], [a, back_])
  ctx.wood.poly([f.at(0, FOOT), f.at(f.length, FOOT), f.at(f.length, EAVE), f.at(m, TOP), f.at(0, EAVE)], [f.n[0], 0, f.n[1]], SAND)
  ctx.wood.poly([side_.at(0, FOOT), side_.at(side_.length, FOOT), side_.at(side_.length, EAVE), side_.at(0, EAVE)], [side_.n[0], 0, side_.n[1]], SAND)
  const box = (w, u0, u1, y0, y1, d = 0.05, colour = RED) => ctx.wood.box(w, u0, u1, y0, y1, 0, d, colour)
  for (const u of [0.06, f.length - 0.06]) box(f, u - 0.06, u + 0.06, FOOT, EAVE, 0.07)
  box(f, 0, f.length, 14.02, 14.2, 0.075)
  box(f, m - 0.95, m + 0.95, BASE, 13.95, 0.05)
  for (const e of [-0.46, 0.46]) {
    ctx.window.poly([f.raw.at(f.length - m - e - 0.26, 12.9, 0.06), f.raw.at(f.length - m - e + 0.26, 12.9, 0.06), f.raw.at(f.length - m - e + 0.26, 13.75, 0.06), f.raw.at(f.length - m - e - 0.26, 13.75, 0.06)], [f.n[0], 0, f.n[1]], [1, 1, 1], [[1, 0], [0, 0], [0, 1], [1, 1]], [0.52, 0.85, 0.3, 0.5])
    if (!near) continue
    ctx.wood.box(f, m + e - 0.3, m + e + 0.3, 11.95, 12.7, 0.05, 0.07, SAND)
    ctx.wood.box(f, m + e - 0.025, m + e + 0.025, 12.05, 12.6, 0.07, 0.085, RED)
    ctx.wood.box(f, m + e - 0.13, m + e + 0.13, 12.36, 12.41, 0.07, 0.087, RED)
  }
  const L = side_.length
  for (let i = 0; i <= 3; i++) box(side_, Math.max(0, (L * i) / 3 - 0.06), Math.min(L, (L * i) / 3 + 0.06), FOOT, EAVE, 0.07)
  for (const y of [12.05, 12.75, 13.95]) box(side_, 0, L, y - 0.05, y + 0.05, 0.075)
  for (let i = 0; i < 3; i++) {
    const [p, q] = [L - ((L * (i + 1)) / 3 - 0.1), L - ((L * i) / 3 + 0.1)]
    ctx.window.poly([side_.raw.at(p, 12.8, 0.03), side_.raw.at(q, 12.8, 0.03), side_.raw.at(q, 13.9, 0.03), side_.raw.at(p, 13.9, 0.03)], [side_.n[0], 0, side_.n[1]], [1, 1, 1], [[1, 0], [0, 0], [0, 1], [1, 1]], [q - p, 1.1, 0.3, 0.5])
    if (near) for (let j = 1; j < 5; j++) ctx.wood.box(side_, (L * i) / 3 + 0.1 + ((L / 3 - 0.2) * j) / 5 - 0.02, (L * i) / 3 + 0.1 + ((L / 3 - 0.2) * j) / 5 + 0.02, 12.8, 13.9, 0.03, 0.06, RED)
  }
  for (const x of [a - 0.25, b]) slab(ctx.roof, [[x, x === b ? EAVE : EAVE - 0.14, front_ - 0.45], [x, x === b ? EAVE : EAVE - 0.14, back_], [a + m, TOP + 0.06, back_], [a + m, TOP + 0.06, front_ - 0.45]], ZINC)
  if (near) streetPlate(ctx, f, '19a', m, 14.55)
  ctx.field.add(a + m, 14, front_ - 1.2, '#ffd3a0', 4, 5)
  ctx.colliders.push({ ring: [[a, front_], [b, front_], [b, back_], [a, back_]] })
}

/** A light roof on green posts in the south corner. */
function greenPorch({ ctx, near }) {
  const [a, b, p, q] = [349, ARMS.x0, z1 + 0.05, ARMS.south - 0.3]
  slab(ctx.roof, [[a - 0.2, 14, p], [a - 0.2, 14, q], [b, 15.2, q], [b, 15.2, p]], ZINC)
  const w = wallOf([a, p], [a, q])
  ctx.wood.box(w, 0, w.length, 13.82, 13.97, -0.06, 0.06, GREEN, { back: true })
  for (const u of [0.1, w.length / 2, w.length - 0.1]) ctx.wood.box(w, u - 0.06, u + 0.06, FOOT, 13.82, -0.06, 0.06, GREEN, { back: true })
  for (const y of near ? [12.2, 12.7] : [12.7]) ctx.wood.box(w, 0, w.length, y - 0.03, y + 0.03, -0.03, 0.03, GREEN, { back: true })
  ctx.colliders.push({ from: [a, p], to: [a, q], r: 0.12 })
}

export function porch(c) {
  const w = front(c)
  for (const [a, b] of [[0, 3], [w.length - 3, w.length]]) frieze(c, w, a, b, eave)
  bothSides((k, at, wall) => side(c, k, wall))
  for (const z of [z0 + 0.62, z1 - 0.62]) jug(c, [x0 + 0.62, z])
  for (const k of [-1, 1]) stairs(c, k)
  hall(c)
  gables(c, w)
  roof(c)
  cellarDoor(c, w)
  redPorch(c)
  greenPorch(c)
  for (const u of [3.45, w.length - 3.45]) pipe(c, w, u, 12, 21.9, 0.32)
  // The front below its open arches, and the walls beside the hall.
  c.ctx.colliders.push({ ring: [[x0, z0], [STAIRS.x0, z0], [STAIRS.x0, z1], [x0, z1]] })
}
