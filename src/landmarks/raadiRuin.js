import { SNOW } from '../city/building.js'
import { ROOF, SURFACE, surfaceValue } from '../city/wallSurfaces.js'
import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { offset } from '../geo/polygon.js'
import { rng } from '../random.js'
import { lid, ngon, skirt, slope } from './classic.js'
import { pierced, reveal, shifted } from './gothic.js'
import { wallsOf } from './masonry.js'
import { face } from './parts/building.js'

// The manor house of Raadi burned in 1944. Its outer walls stand without a roof, and metal caps keep the rain off them.
export const ids = [30236937]

const BRICK = rgb('#bd6a48')
const OLD = rgb('#e6d9c2')
const BASE = rgb('#aa9d8c')
const CAP = rgb('#363c44')
const BOARDS = rgb('#2b2724')
const WOOD = rgb('#5b5149')

const THICK = 0.7
/** Heights above the ground at the foot. The wall is 7 m high in the 3D building model. */
const FOOT = 1.7
const WALL = 6.5
/** On this side the walls towards the lake are bare brick. The others still have most of their plaster. */
const LAKE = [5, 14]
/** The end towards Narva mnt has a wooden gable and a roof. */
const GABLE = 16
const ROOFED = 9
/** Walls between the rooms, from the aerial photo. */
const CROSS = [[[1080, -2120.8], [1090.4, -2134.2]], [[1054, -2141], [1061.6, -2151.6]]]

export function build(ctx, site) {
  const { far, ground, ring } = site
  const random = rng(site.id)
  const levels = ring.map(([x, z]) => ground(x, z))
  const base = Math.max(...levels)
  const low = Math.min(...levels) - base - 0.6
  const inner = offset(ring, -THICK)
  const [out, back] = [wallsOf(ring, base), wallsOf(inner, base)]
  const skin = (brick) => {
    ctx.plaster.surface = surfaceValue(brick ? SURFACE.brick : SURFACE.peeling, 0.5)
    return brick ? BRICK : OLD
  }
  ctx.colliders.push({ ring })

  out.forEach((wall, i) => {
    const L = wall.length
    const brick = i >= LAKE[0] && i <= LAKE[1]
    const n = L > 2.4 ? Math.max(1, Math.round(L / 3.4)) : 0
    const windows = Array.from({ length: n }, (_, k) => ({ s: ((k + 0.5) * L) / n, w: 1.15, y: 2.6, h: random() < 0.25 ? 1.9 : 2.3, rise: random() < 0.2 ? 0.3 : 0, arc: 6 }))
    const bottom = surfaceValue(SURFACE.granite, 0.2)
    const colour = skin(brick)
    if (far) face(ctx.plaster, wall, 0, L, FOOT, WALL, colour)
    else pierced(ctx.plaster, wall, [0, L], [FOOT, WALL], windows, colour)
    for (const o of windows) {
      if (!far) reveal(ctx.plaster, wall, o, 0.25, colour, { sill: true })
      const behind = far ? shifted(wall, 0.02) : shifted(wall, -0.25)
      face(ctx.wood, behind, o.s - o.w / 2, o.s + o.w / 2, o.y, o.y + o.h + o.rise, BOARDS)
      if (!far) for (let y = o.y + 0.3; y < o.y + o.h; y += 0.3) face(ctx.wood, behind, o.s - o.w / 2, o.s + o.w / 2, y, y + 0.025, WOOD, 0.01)
    }
    // Where plaster fell off, the bricks show.
    if (!brick && !far) for (let k = 0; k < L / 2.6; k++) {
      const [s, y, r] = [1 + random() * Math.max(0, L - 2), FOOT + 0.2 + random() * 4.4, 0.35 + random() * 0.5]
      if (windows.some((o) => Math.abs(o.s - s) < o.w / 2 + r * 1.5) || s < r * 1.5 || s > L - r * 1.5 || y - r < FOOT || y + r > WALL) continue
      skin(true)
      ctx.plaster.poly(Array.from({ length: 9 }, (_, j) => {
        const [a, q] = [(j / 9) * Math.PI * 2, r * (0.6 + 0.4 * random())]
        return wall.at(s + Math.cos(a) * q * 1.4, y + Math.sin(a) * q, 0.012)
      }), [wall.n[0], 0, wall.n[1]], BRICK)
    }
    ctx.plaster.surface = bottom
    ctx.plaster.box(wall, -0.06, L + 0.06, low, 0.4, -0.1, 0.2, BASE)
    // The lower storey is bare brick where the wall above has plaster, and the other way round.
    const lower = skin(!brick)
    ctx.plaster.box(wall, -0.06, L + 0.06, 0.4, FOOT, -0.1, 0.12, lower)
    if (!brick && !far) {
      skin(false)
      ctx.plaster.box(wall, 0, L, WALL - 0.75, WALL - 0.6, 0, 0.1, OLD)
      ctx.plaster.box(wall, -0.1, L + 0.1, WALL - 0.2, WALL, 0, 0.2, OLD)
    }
    // The inside of a wall looks in the other direction.
    const inside = { ...back[i], n: back[i].n.map((v) => -v) }
    face(ctx.plaster, inside, 0, inside.length, low, WALL, skin(true))
  })

  caps()
  for (const [a, b] of CROSS) cross(a, b)
  bay()
  roof()
  ctx.plaster.surface = 0

  function cross(a, b) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const r = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
    const wall = wallFrame(a, r, [r[1], -r[0]], base)
    ctx.plaster.box(wall, 0, length, low, WALL - 1, -0.3, 0.3, skin(false), { back: true, topColour: SNOW })
  }

  /** Metal cover on the top of the walls, higher in the middle. */
  function caps() {
    ctx.roof.surface = surfaceValue(ROOF.tin, 0.2)
    const y = base + WALL
    const [eave, ridge, rear] = [offset(ring, 0.3), offset(ring, -THICK / 2), offset(ring, -THICK - 0.3)]
    ring.forEach((_, i) => {
      if (i === GABLE) return
      const j = (i + 1) % ring.length
      const p = (r, k, h) => [r[k][0], y + h, r[k][1]]
      slope(ctx.roof, [p(eave, i, 0), p(eave, j, 0), p(ridge, j, 0.5), p(ridge, i, 0.5)], CAP)
      slope(ctx.roof, [p(rear, i, 0), p(rear, j, 0), p(ridge, j, 0.5), p(ridge, i, 0.5)], CAP)
      if (far) return
      slope(ctx.paint, [p(eave, i, 0), p(eave, j, 0), p(rear, j, 0), p(rear, i, 0)], CAP, -1)
    })
  }

  /** Round corner room towards the lake, with four tall windows. */
  function bay() {
    const c = [1099.2, -2103.6]
    const round = ngon(c, 2.7, far ? 10 : 20)
    const y = (h) => base + h
    skin(false)
    skirt(ctx.plaster, round, y(low), round, y(WALL + 0.1), OLD)
    const band = offset(round, 0.14)
    for (const h of [FOOT + 0.1, WALL - 0.3]) {
      skirt(ctx.plaster, band, y(h), band, y(h + 0.25), OLD)
      lid(ctx.plaster, band, y(h), OLD, -1)
      lid(ctx.snow, band, y(h + 0.25), SNOW)
    }
    const eave = offset(round, 0.4)
    ctx.roof.surface = surfaceValue(ROOF.tin, 0.2)
    eave.forEach((p, i) => {
      const q = eave[(i + 1) % eave.length]
      slope(ctx.roof, [[p[0], y(WALL + 0.1), p[1]], [q[0], y(WALL + 0.1), q[1]], [c[0], y(WALL + 0.8), c[1]]], CAP)
    })
    lid(ctx.paint, eave, y(WALL + 0.1), CAP, -1)
    for (const wall of wallsOf(ngon(c, 2.74, 10, 0.3), base)) {
      // Only the windows on the outside of the house.
      const [x, , z] = wall.at(wall.length / 2, 0, 1)
      if ((x - 1090) * 0.6 + (z + 2112) * 0.8 < 9) continue
      face(ctx.wood, wall, wall.length / 2 - 0.5, wall.length / 2 + 0.5, 2.6, 4.9, BOARDS, 0.01)
    }
    ctx.colliders.push({ x: c[0], z: c[1], r: 2.75 })
  }

  function roof() {
    const wall = out[GABLE]
    const L = wall.length
    const [m, eaves, ridge] = [L / 2, WALL + 0.05, WALL + 3.6]
    ctx.wood.poly([wall.at(-0.3, eaves, 0.1), wall.at(L + 0.3, eaves, 0.1), wall.at(m, ridge, 0.1)], [wall.n[0], 0, wall.n[1]], WOOD)
    ctx.plaster.surface = surfaceValue(SURFACE.brick, 0.5)
    ctx.plaster.poly([wall.at(0, low, -ROOFED), wall.at(L, low, -ROOFED), wall.at(L, eaves, -ROOFED), wall.at(m, ridge - 0.15, -ROOFED), wall.at(0, eaves, -ROOFED)], [-wall.n[0], 0, -wall.n[1]], BRICK)
    ctx.roof.surface = surfaceValue(ROOF.tin, 0.2)
    const fall = (ridge - eaves) / m
    for (const k of [0, 1]) {
      const [s, e] = [k ? L + 0.6 : -0.6, eaves - 0.6 * fall + 0.1]
      const corners = [wall.at(s, e, 0.6), wall.at(m, ridge + 0.1, 0.6), wall.at(m, ridge + 0.1, -ROOFED - 0.4), wall.at(s, e, -ROOFED - 0.4)]
      slope(ctx.roof, corners, CAP)
      slope(ctx.paint, corners.map(([x, y, z]) => [x, y - 0.12, z]), WOOD, -1)
      if (!far) for (const d of [0.6, -ROOFED - 0.4]) ctx.paint.poly([wall.at(s, e - 0.12, d), wall.at(m, ridge - 0.02, d), wall.at(m, ridge + 0.1, d), wall.at(s, e, d)], d > 0 ? [wall.n[0], 0, wall.n[1]] : [-wall.n[0], 0, -wall.n[1]], CAP)
    }
  }
}
