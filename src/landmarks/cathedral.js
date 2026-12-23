import * as THREE from 'three'
import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { edge } from '../geo/polygon.js'
import { rng } from '../random.js'
import { axes, band, block, glazing, infill, outline, pierced, reveal, shifted, shrink, snowOn, stepped, topAt } from './gothic.js'

// All measures are in local axes: s runs east from the west front, t runs north
// from the south side. Heights come from the national LOD2 model and laser scan.
const CORNER = [-484.1, -2.9]
const ANGLE = 0.0417
const [SOUTH, NORTH] = [22.4, 23.1]
const [DEEP, WIDE] = [13.9, 32.1]
const [GAP0, GAP1] = [13.8, 19.6]
const NAVE = { from: DEEP, to: 47.6, bay: 5.62, top: 17.6, walls: [[10, 11.6, -1], [21.6, 23.2, 1]] }
const SPRING = 6.6
const [EAVE, RIDGE, MIDDLE] = [18.4, 26.2, 15.6]
const CHOIR = { from: 60.8, to: 80.2, south: 2.6, north: 28.6, radius: 13 }

const BRICK = rgb('#bd7d63')
const DARK = rgb('#95604c')
const LIME = rgb('#c2ab8c')
const WHITE = rgb('#e6dfd2')
const STONE = rgb('#6d6a66')
const SLATE = rgb('#4b545c')
const SNOW = rgb('#c9d2e0')

export const ids = [68815]

export function build(ctx, site) {
  const near = !site.far
  const heights = site.ring.map(([x, z]) => site.ground(x, z))
  const f = axes(CORNER, ANGLE, Math.max(...heights))
  const c = { ctx, f, near, brick: ctx.brick ?? ctx.plaster, foot: Math.min(...heights) - f.base - 0.6, random: rng(site.id), detail: rng(site.id + 1), arc: near ? 10 : 2 }
  towers(c)
  westFront(c)
  nave(c)
  aisles(c)
  museum(c)
  lights(c)
}

/** A lancet with a stepped brick frame, as in the towers. */
function lancet(c, wall, o, { steps = c.near ? 2 : 0, lit = 0 } = {}) {
  const inner = stepped(c.brick, wall, o, DARK, { steps, inset: 0.2, depth: 0.24 })
  reveal(c.brick, inner.wall, inner.o, 0.7, DARK)
  infill(c.ctx.paint, shifted(inner.wall, -0.7), inner.o, rgb('#0b0c10'))
  if (lit) infill(c.ctx.glow, shifted(inner.wall, -0.6), inner.o, [2.2, 1.25, 0.5])
  if (c.near) snowOn(c.ctx, wall, o.s - o.w / 2, o.s + o.w / 2, o.y, -0.4, 0, 0.05)
}

const slit = (s, y) => ({ s, y, w: 0.34, h: 1.1, rise: 0, slit: true })

function front(c, wall, range, y1, openings, breaks) {
  const list = c.near ? openings : openings.filter((o) => !o.slit)
  const own = list.map((o) => ({ ...o, arc: c.arc }))
  pierced(c.brick, wall, range, [c.foot, y1], own, BRICK, breaks)
  for (const o of own) {
    if (!o.slit) lancet(c, wall, o, { lit: o.lit })
    else {
      reveal(c.brick, wall, o, 0.4, DARK)
      infill(c.ctx.paint, shifted(wall, -0.4), o, rgb('#0b0c10'))
    }
  }
}

function towers(c) {
  const { ctx, f, near } = c
  const west = f.west(0)
  // The positions of the windows were measured on a photo of the west front.
  front(c, west, [0, GAP0 - 0.4], SOUTH, [
    { s: 5.0, w: 1.7, y: 16.7, h: 2.2, rise: 1.3 }, { s: 5.0, w: 1.8, y: 10.8, h: 3.7, rise: 1.4 },
    { s: 6.85, w: 2.1, y: 3.9, h: 3.7, rise: 1.7 }, { s: 2.2, w: 1.3, y: 8.7, h: 2, rise: 0.6 },
    slit(11.5, 15.7), slit(9.1, 13.2), slit(7.7, 13.2), slit(2.5, 13.2), slit(11.8, 10), slit(8.9, 9.5), slit(2.2, 17.7),
  ])
  // The top storey of the north tower is broken: two window arches stand above the edge.
  const jagged = [22.2, 24.9, 26.4, 28.9, 20.4, 21.2, 25.3, 25.9, 30, 30.8]
  const top = (t) => (Math.abs(t - 27.7) < 1.25 || Math.abs(t - 23.4) < 1.25 ? 22.6 : (t > 20.4 && t < 21.2) || (t > 25.3 && t < 25.9) || (t > 30 && t < 30.8) ? 19.9 : 20.7)
  front(c, west, [GAP1 + 0.2, WIDE], top, [
    { s: 27.7, w: 2.1, y: 18.3, h: 2.1, rise: 1.6 }, { s: 23.4, w: 2.1, y: 18.3, h: 2.1, rise: 1.6 },
    { s: 25.5, w: 1.6, y: 14.5, h: 2.4, rise: 1.2 }, { s: 26.1, w: 2.1, y: 7.9, h: 3.2, rise: 1.7 },
    { s: 26.0, w: 1.8, y: 3.1, h: 2.3, rise: 1.4 }, { ...slit(21.1, 17.4), w: 0.5, lit: 1 },
  ], jagged)
  pierced(c.brick, shifted(west, -0.72), [GAP1, WIDE], [19.5, NORTH], [], BRICK)

  front(c, f.south(0), [0, DEEP], SOUTH, [
    { s: 5.6, w: 1.7, y: 16.2, h: 2.6, rise: 1.4 }, { s: 5.6, w: 1.8, y: 11, h: 3.6, rise: 1.5 },
    { s: 8.6, w: 1.6, y: 12.6, h: 2.2, rise: 1.3 }, { s: 7.2, w: 1.1, y: 4.8, h: 2.1, rise: 0.5 },
    slit(2.6, 13.2), slit(2.1, 18), slit(2.2, 9.6), slit(8.3, 9.2), slit(11, 9.3),
  ])
  front(c, f.north(WIDE), [0, DEEP], NORTH, [
    { s: 10.2, w: 1.6, y: 16.6, h: 2.2, rise: 1.3 }, slit(4.2, 19.4), slit(9.8, 11), slit(6, 7), slit(12.4, 14),
  ])
  for (const [t0, t1, h] of [[0, GAP0, SOUTH], [GAP1, WIDE, NORTH]]) {
    front(c, f.east(DEEP), [t0, t1], h, [slit((t0 + t1) / 2, 19)])
    ctx.snow.poly([f.at(0, t0, h - 0.15), f.at(DEEP, t0, h - 0.15), f.at(DEEP, t1, h - 0.15), f.at(0, t1, h - 0.15)], [0, 1, 0], SNOW)
    // Dark metal edge and the railing of the viewing platform.
    for (const [wall, a, b] of [[f.south(t0), 0, DEEP], [f.north(t1), 0, DEEP], [f.west(0), t0, t1], [f.east(DEEP), t0, t1]]) {
      const back = wall === f.west(0) && t0 ? -0.7 : 0
      ctx.metal.box(wall, a, b, h - 0.06, h + 0.06, back - 0.35, back + 0.05, rgb('#22252a'), { back: true })
      snowOn(ctx, wall, a, b, h + 0.06, back - 0.3, back, 0.07)
      if (!near) continue
      for (const y of [0.55, 1.05]) ctx.metal.box(wall, a, b, h + y, h + y + 0.04, -0.85, -0.81, rgb('#1b1d20'), { back: true })
      for (let s = a + 0.4; s < b; s += 1.6) ctx.metal.box(wall, s, s + 0.04, h, h + 1.08, -0.85, -0.81, rgb('#1b1d20'), { back: true })
    }
    ctx.colliders.push({ ring: f.ring(0, DEEP, t0, t1) })
  }
  // The faces that look into the passage between the towers.
  pierced(c.brick, shifted(f.north(GAP0), -0.01), [0, DEEP], [c.foot, SOUTH], [], BRICK)
  pierced(c.brick, f.south(GAP1), [0, DEEP], [c.foot, NORTH], [], BRICK)
  pierced(ctx.plaster, shifted(f.north(GAP0), 0.02), [6.5, 9.4], [2, 9], [], LIME)
  pierced(ctx.plaster, shifted(f.south(GAP1), 0.02), [5.2, 8], [3, 11], [], LIME)

  // Granite foot and corner stones.
  const granite = (wall, a, b, y0, y1, d) => ctx.plaster.box(wall, a, b, y0, y1, 0, d, STONE)
  for (const [wall, a, b] of [[west, 0, GAP0 - 0.4], [west, GAP1 + 0.2, WIDE], [f.south(0), 0, DEEP], [f.north(WIDE), 0, DEEP]]) granite(wall, a, b, c.foot, 0.75, 0.07)
  if (!near) return
  for (const [wall, corner, sign] of [[west, 0, 1], [f.south(0), 0, 1], [west, WIDE, -1], [f.north(WIDE), 0, 1]]) {
    for (let y = 0.75, k = 0; y < 8.4; y += 0.62, k++) {
      const [a, b] = [corner, corner + sign * (k % 2 ? 0.45 : 0.95)]
      if (k !== 5 && k !== 8) granite(wall, Math.min(a, b), Math.max(a, b), y, y + 0.58, 0.03)
    }
  }
  const door = { s: 11.7, w: 0.95, y: 0.35, h: 2.1, rise: 0 }
  ctx.wood.box(f.south(0), door.s - 0.48, door.s + 0.48, 0.35, 2.45, 0, 0.05, rgb('#2b2f36'))
  ctx.plaster.box(f.south(0), door.s - 0.8, door.s + 0.8, c.foot, 0.35, 0, 1.1, STONE, { topColour: SNOW })
}

/** The wall between the towers with the main portal and the blind arcade above it. */
function westFront(c) {
  const { ctx, f, near } = c
  const [t0, t1] = [GAP0 - 0.4, GAP1 + 0.2]
  const middle = (t0 + t1) / 2
  const wall = f.west(0.9)
  const [low, high] = [20.5, 21.3]
  const portal = { s: middle - 0.1, w: 5.2, y: c.foot, h: 3.1 - c.foot, rise: 3.9, arc: c.near ? 14 : 6 }
  const small = [-1.35, 1.35].map((d) => ({ s: middle + d, w: 0.72, y: 16.2, h: 1.3, rise: 0.4, arc: c.arc }))
  const blind = [...Array(6)].map((_, k) => ({ s: t0 + 0.75 + k * 0.98, w: 0.7, y: 9.6, h: 3.6, rise: 0.8, arc: c.arc }))
  pierced(c.brick, wall, [t0, t1], [c.foot, low], near ? [portal, ...small, ...blind] : [portal, ...small], BRICK)
  const door = stepped(c.brick, wall, portal, DARK, { steps: near ? 4 : 2, inset: near ? 0.2 : 0.4, depth: near ? 0.22 : 0.44 })
  reveal(c.brick, door.wall, door.o, 0.75, DARK, { sill: false })
  const back = f.east(2.53)
  pierced(c.brick, back, [GAP0, GAP1], [c.foot, low], [door.o, ...small], BRICK)
  battlements(c, [0.9, 2.53], [t0, t1], [low, high])
  for (const o of small) reveal(c.brick, wall, o, 1.63, DARK)
  if (near) {
    for (const o of blind) {
      reveal(c.brick, wall, o, 0.22, DARK)
      infill(ctx.plaster, shifted(wall, -0.22), o, LIME)
    }
    for (let k = 0; k < 7; k++) ctx.plaster.box(wall, t0 + 0.32 + k * 0.94, t0 + 0.72 + k * 0.94, 14.25, 14.65, 0, 0.04, DARK)
  }
  for (const [y, d] of [[8.75, 0.32], [8.05, 0.2]]) {
    c.brick.box(wall, t0, t1, y, y + 0.2, 0, d, DARK)
    snowOn(ctx, wall, t0, t1, y + 0.2, 0, d - 0.03, 0.06)
  }
  // Boulders fill the broken foot of the portal on both sides.
  const random = c.detail
  for (const side of [-1, 1]) {
    const inner = middle - 0.1 + side * (door.o.w / 2)
    const outer = middle + side * 3.05
    for (let k = 0; k < (near ? 26 : 0); k++) {
      const [t, y, r] = [inner + (outer - inner) * random(), random() * 2.5, random.range(0.2, 0.36)]
      const m = new THREE.Matrix4().makeRotationY(random() * 6).setPosition(...f.at(0.72, t, y))
      ctx.plaster.add(new THREE.IcosahedronGeometry(r, 1).scale(1, 0.8, 0.7), m, STONE.map((v) => v * random.range(0.7, 1.3)))
    }
    ctx.colliders.push({ ring: f.ring(0.6, 2.53, Math.min(inner, outer), Math.max(inner, outer)) })
  }
  // Plank roofs that keep rain off the broken inner walls.
  if (!near) return
  for (const [wallIn, y] of [[f.north(GAP0), 7.4], [f.south(GAP1), 7.0]]) {
    const [a, b, d, e] = [wallIn.at(4.6, y + 1.3, 0), wallIn.at(13, y + 1.3, 0), wallIn.at(13, y, 1.35), wallIn.at(4.6, y, 1.35)]
    const n = [wallIn.n[0] * 0.69, 0.72, wallIn.n[1] * 0.69]
    ctx.wood.poly([a, b, d, e], n.map((v) => -v), rgb('#5b4a3b'))
    ctx.snow.poly([a, b, d, e].map(([x, h, z]) => [x, h + 0.09, z]), n, SNOW)
    ctx.wood.poly([e, d, [d[0], d[1] + 0.09, d[2]], [e[0], e[1] + 0.09, e[2]]], [wallIn.n[0], 0, wallIn.n[1]], rgb('#5b4a3b'))
  }
}

/** Top of the wall between the towers: snow with raised blocks. */
function battlements({ ctx, f, brick }, [s0, s1], [t0, t1], [low, high]) {
  const top = (a, b, y) => ctx.snow.poly([f.at(s0, a, y), f.at(s1, a, y), f.at(s1, b, y), f.at(s0, b, y)], [0, 1, 0], SNOW)
  top(t0, t1, low)
  const ends = [t0, ...[...Array(4)].flatMap((_, k) => [t0 + 0.8 + k * 1.55, t0 + 1.25 + k * 1.55]), t1]
  for (let k = 0; k < ends.length; k += 2) {
    block(brick, f, [s0, s1], [ends[k], ends[k + 1]], [low, high], BRICK)
    top(ends[k], ends[k + 1], high + 0.06)
  }
}

/** Two open arcades. The player can walk between the pillars. */
function nave(c) {
  const { ctx, f, near } = c
  const { from, to, bay, top, walls } = NAVE
  const bays = [...Array(6)].map((_, k) => from + bay * (k + 0.5))
  const arch = (s) => ({ s, w: bay - 0.95, y: c.foot, h: SPRING - c.foot, rise: 4, arc: c.near ? 12 : 4 })
  const clear = (s) => ({ s, w: 1.75, y: 13.6, h: 1.4, rise: 1.35, arc: c.arc })
  const lines = [...Array(7)].map((_, k) => from + bay * k)

  for (const [t0, t1, side] of walls) {
    const [outer, inner] = side < 0 ? [f.south(t0), f.north(t1)] : [f.north(t1), f.south(t0)]
    const thick = t1 - t0
    const arches = bays.map(arch)
    const windows = bays.map(clear)
    pierced(c.brick, outer, [from, to], [c.foot, top], [...arches, ...windows], BRICK)
    pierced(c.brick, inner, [from, to], [c.foot, 10.9], arches, BRICK)
    pierced(c.brick, inner, [from, to], [13.2, top], windows, BRICK)
    const niches = near ? bays.flatMap((s) => [-1.65, -0.55, 0.55, 1.65].map((d) => ({ s: s + d, w: 0.62, y: 11.2, h: 1.0, rise: 0.5, arc: 6 }))) : []
    pierced(ctx.plaster, inner, [from, to], [10.9, 13.2], niches, LIME)
    for (const o of niches) {
      reveal(ctx.plaster, inner, o, 0.14, LIME)
      infill(ctx.plaster, shifted(inner, -0.14), o, LIME.map((v) => v * 0.8))
    }
    for (const o of arches) {
      // The pillar edges are stepped, and the underside of each arch keeps its old plaster.
      const step = shrink(o, 0.22)
      if (!near) {
        reveal(c.brick, outer, o, thick, BRICK, { sill: false, archBuilder: ctx.plaster, archColour: LIME })
        continue
      }
      for (const wall of [outer, inner]) {
        reveal(c.brick, wall, o, 0.3, BRICK, { sill: false, archBuilder: ctx.plaster, archColour: LIME })
        band(c.brick, shifted(wall, -0.3), o, step, BRICK)
      }
      reveal(c.brick, shifted(outer, -0.3), step, thick - 0.6, BRICK, { sill: false, archBuilder: ctx.plaster, archColour: LIME })
      for (const wall of [outer, inner]) ring(c, wall, o)
    }
    for (const o of windows) {
      reveal(c.brick, outer, o, thick, DARK)
      if (near) snowOn(ctx, outer, o.s - o.w / 2, o.s + o.w / 2, o.y, -thick + 0.2, -0.1, 0.1)
    }
    ctx.metal.box(outer, from, to, top, top + 0.06, -thick - 0.05, 0.05, rgb('#22252a'), { back: true })
    snowOn(ctx, outer, from, to, top + 0.06, -thick, 0, 0.12)

    lines.forEach((s, k) => {
      const half = 0.47
      const [a, b] = [Math.max(from, s - half), Math.min(to, s + half)]
      ctx.colliders.push({ ring: f.ring(a - 0.22, b + 0.22, t0, t1) })
      if (k === 0 || k === 6) return
      // Terracotta band where the arches start.
      if (near) {
        for (const wall of [outer, inner]) c.brick.box(wall, s - half - 0.05, s + half + 0.05, SPRING - 0.1, SPRING + 0.05, 0, 0.1, DARK)
        shafts(c, inner, s)
        for (const d of [-0.36, 0, 0.36]) ctx.plaster.box(inner, s + d - 0.07, s + d + 0.07, c.foot, 1.5 + 0.5 * c.detail(), 0, 0.16, rgb('#8f8a82'))
      }
      c.brick.box(outer, s - 0.45, s + 0.45, SPRING + 1.6, 14.4, 0, 0.55, BRICK)
      cap(c, outer, s - 0.5, s + 0.5, 14.4, 0.62, 0.7)
      if (near && k % 2) ctx.wood.box(outer, s - 0.42, s + 0.42, 13.3, 14.35, 0.55, 1.1, rgb('#57524b'))
    })
  }
}

/** Raised row of bricks around an arch. */
function ring(c, wall, o) {
  const wide = { ...o, w: o.w + 0.5, rise: o.rise + 0.3, y: o.y + o.h, h: 0 }
  band(c.brick, shifted(wall, 0.04), wide, { ...o, y: o.y + o.h, h: 0 }, DARK)
}

/** Round shafts in front of a pillar, up to the lost vaults. */
function shafts(c, wall, s) {
  const N = 6
  for (const [d, r, top] of [[-0.3, 0.1, SPRING], [0, 0.15, 12.6], [0.3, 0.1, SPRING]]) {
    for (let k = 0; k < N; k++) {
      const [a, b] = [(k / N) * Math.PI, ((k + 1) / N) * Math.PI]
      const m = (a + b) / 2
      const p = (q, y) => wall.at(s + d - Math.cos(q) * r, y, Math.sin(q) * r)
      const n = [-wall.r[0] * Math.cos(m) + wall.n[0] * Math.sin(m), 0, -wall.r[1] * Math.cos(m) + wall.n[1] * Math.sin(m)]
      c.brick.poly([p(a, c.foot), p(b, c.foot), p(b, top), p(a, top)], n, BRICK, [[a, c.foot], [b, c.foot], [b, top], [a, top]].map(([q, y]) => [q * r, y]))
    }
  }
}

/** Sloping slate cover with snow on top of a buttress. */
function cap(c, wall, s0, s1, y, depth, rise) {
  const length = Math.hypot(depth, rise)
  const n = [(wall.n[0] * rise) / length, depth / length, (wall.n[1] * rise) / length]
  const top = (lift) => [wall.at(s0, y + rise + lift, 0), wall.at(s1, y + rise + lift, 0), wall.at(s1, y + lift, depth), wall.at(s0, y + lift, depth)]
  c.ctx.snow.poly(top(0.06), n, SNOW)
  c.ctx.metal.poly([wall.at(s0, y - 0.08, depth), wall.at(s1, y - 0.08, depth), wall.at(s1, y + 0.06, depth), wall.at(s0, y + 0.06, depth)], [wall.n[0], 0, wall.n[1]], SLATE)
  if (!c.near) return
  for (const [s, sign] of [[s0, -1], [s1, 1]]) c.brick.poly([wall.at(s, y, 0), wall.at(s, y, depth), wall.at(s, y + rise, 0)], [wall.r[0] * sign, 0, wall.r[1] * sign], BRICK)
}

/** Free-standing pier of an aisle wall. */
function pier(c, [s0, s1], [t0, t1], h) {
  const { f, ctx } = c
  block(c.brick, f, [s0, s1], [t0, t1], [c.foot, h], BRICK)
  block(ctx.snow, f, [s0 + 0.04, s1 - 0.04], [t0 + 0.04, t1 - 0.04], [h, h + 0.1], SNOW)
  ctx.colliders.push({ ring: f.ring(s0, s1, t0, t1) })
}

/** Flying buttress from a pier at `t0` up to the nave wall at `t1`. */
function flyer(c, s, t0, t1, low, high) {
  const { f, ctx } = c
  const N = c.near ? 8 : 3
  const half = 0.42
  const under = (k) => [t0 + (t1 - t0) * (k / N), low - 1.6 + (high - low + 0.6) * Math.sin((k / N) * Math.PI * 0.5)]
  const over = (k) => [t0 + (t1 - t0) * (k / N), low + (high - low) * Math.sin((k / N) * Math.PI * 0.42) / Math.sin(Math.PI * 0.42)]
  for (let k = 0; k < N; k++) {
    const [a, b, d, e] = [under(k), under(k + 1), over(k + 1), over(k)]
    for (const side of [-1, 1]) c.brick.poly([a, b, d, e].map(([t, y]) => f.at(s + side * half, t, y)), f.direction(side, 0), BRICK)
    const strip = (p, q, up, builder, colour, lift = 0) => {
      const [dt, dy] = [q[0] - p[0], q[1] - p[1]]
      const l = Math.hypot(dt, dy)
      const sign = up * Math.sign(dt)
      builder.poly([f.at(s - half, p[0], p[1] + lift), f.at(s + half, p[0], p[1] + lift), f.at(s + half, q[0], q[1] + lift), f.at(s - half, q[0], q[1] + lift)], f.direction(0, (-dy / l) * sign, (dt / l) * sign), colour)
    }
    strip(a, b, -1, c.brick, DARK)
    strip(e, d, 1, ctx.snow, SNOW, 0.05)
  }
}

function aisles(c) {
  const { ctx, f, near } = c
  const at = (k) => NAVE.from + NAVE.bay * k
  // South side: piers and low walls with open gaps between them.
  pier(c, [DEEP, 16.6], [0.2, 4.6], 8.2)
  pier(c, [DEEP, 15.2], [4.6, 7.2], 5.4)
  pier(c, [at(1) - 1.25, at(1) + 1.25], [0, 5], 7.2)
  pier(c, [at(2) - 1.25, at(2) + 1.25], [0, 5], 3.1)
  pier(c, [at(4) - 1.25, at(4) + 1.25], [0, 5], 8.4)
  pier(c, [at(1) + 1.25, at(2) - 1.25], [0.6, 1.5], 2.4)
  flyer(c, at(1), 4.6, 10, 7.4, 10.8)
  flyer(c, at(4), 4.6, 10, 8.6, 11)
  // North side: three pieces of the outer wall with higher piers at their ends.
  const [n0, n1] = [26.3, 31.1]
  for (const [a, b, high] of [[18, 20.1, 9.4], [23.9, 25.4, 8.6], [29.6, 31.7, 8.2], [34.7, 36.8, 8.6], [41.2, 43.4, 7.4], [44.8, 47, 8.8]]) pier(c, [a, b], [n0, n1], high)
  for (const [a, b] of [[20.1, 23.9], [31.7, 34.7], [43.4, 44.8]]) pier(c, [a, b], [n1 - 1.2, n1], 2.7)
  for (const [k, t] of [[2, n0 + 0.3], [3, n0 + 0.3], [4, n0 + 0.3], [5, n0 + 0.3]]) flyer(c, at(k), t, 23.2, 8.2, 10.6)

  // The bay next to the north tower has a metal roof, and a path leads through it.
  const wall = f.north(n1)
  const gate = { s: 16.1, w: 3.2, y: c.foot, h: 5.6 - c.foot, rise: 2.8, arc: c.arc }
  for (const [face, sign] of [[wall, 1], [f.south(n1 - 1.1), -1]]) {
    pierced(c.brick, face, [DEEP, 18], [c.foot, 9.4], [gate], BRICK)
    if (sign > 0) reveal(c.brick, face, gate, 1.1, DARK, { sill: false })
  }
  ctx.colliders.push({ ring: f.ring(DEEP, gate.s - gate.w / 2, n1 - 1.1, n1) }, { ring: f.ring(gate.s + gate.w / 2, 18, n1 - 1.1, n1) })
  block(c.brick, f, [19.4, 20.1], [23.2, n0], [c.foot, 9.4], BRICK)
  ctx.colliders.push({ ring: f.ring(19.4, 20.1, 23.2, n0) })
  pierced(c.brick, f.east(20.1), [23.2, n1], [9.4, (t) => 9.5 + ((n1 + 0.4 - t) / 8.3) * 5.4], [], BRICK)
  const [low, high] = [9.5, 15.1]
  const rise = high - low
  const run = n1 + 0.6 - 23.2
  const l = Math.hypot(rise, run)
  const roof = (y) => [f.at(DEEP, 23.2, high + y), f.at(20.6, 23.2, high + y), f.at(20.6, n1 + 0.6, low + y), f.at(DEEP, n1 + 0.6, low + y)]
  ctx.roof.poly(roof(0.12), f.direction(0, rise / l, run / l), SLATE)
  ctx.wood.poly(roof(0), f.direction(0, -rise / l, -run / l), rgb('#5a3a2a'))
  ctx.metal.box(f.north(n1 + 0.6), DEEP, 20.6, low - 0.06, low + 0.14, -0.02, 0.05, SLATE)
  if (near) for (let k = 0; k < 5; k++) {
    const s = DEEP + 0.6 + k * 1.4
    const p = (d, t, y) => f.at(s + d, t, y)
    ctx.wood.poly([p(-0.06, 23.2, high - 0.14), p(0.06, 23.2, high - 0.14), p(0.06, n1, low + 0.26), p(-0.06, n1, low + 0.26)], f.direction(0, -rise / l, -run / l), rgb('#3f291f'))
  }
}

const slope = (t) => RIDGE - Math.abs(t - MIDDLE) * 0.6

function museum(c) {
  const { ctx, f, near } = c
  const [w0, w1] = [NAVE.to, CHOIR.from]
  const lit = () => (c.random() < 0.45 ? c.random.range(0.35, 0.8) : 0.06)
  const window = (wall, o, { steps = 1, bars = [1, 3], frame = near, light = lit() } = {}) => {
    const p = { ...o, arc: c.arc }
    const inner = stepped(c.brick, wall, p, DARK, { steps: near ? steps : 0, inset: 0.14, depth: 0.2 })
    glazing(ctx, shifted(inner.wall, -0.02), inner.o, light, c.random(), { bars, frame })
    if (near) snowOn(ctx, wall, p.s - p.w / 2, p.s + p.w / 2, p.y, -0.15, 0.08, 0.05)
    return p
  }

  // West wall towards the ruin. The hip of the roof starts above it.
  const west = f.west(w0)
  const westWindows = [
    { s: 4.6, w: 1.5, y: 1.4, h: 2.6, rise: 1.2 }, { s: 4.6, w: 1.5, y: 7.2, h: 2.2, rise: 1.2 },
    { s: 16.6, w: 2.2, y: 1.2, h: 3, rise: 1.6 }, { s: 16.6, w: 1.6, y: 8.4, h: 2.4, rise: 1.3 }, { s: 16.6, w: 1.4, y: 14.8, h: 1.8, rise: 1.1 },
    { s: 27, w: 1.5, y: 1.4, h: 2.6, rise: 1.2 }, { s: 27, w: 1.5, y: 7.2, h: 2.2, rise: 1.2 },
  ].map((o) => ({ ...o, arc: c.arc }))
  const profile = (t) => (t < 9 ? 10.3 + ((t + 0.2) / 8.7) * 5.9 : t > 22.6 ? 10.2 + ((31.6 - t) / 9) * 6.1 : 22.2)
  pierced(c.brick, west, [0, 31.1], [c.foot, profile], westWindows, BRICK, [9, 22.6])
  westWindows.forEach((o) => window(west, o))

  // Side aisles with lean-to roofs.
  for (const [wall, t, inner, low, top] of [[f.south(0), 0, 8.6, 10.3, 16.2], [f.north(31.1), 31.1, 22.5, 10.2, 16.2]]) {
    const list = [50, 54.2, 58.4].flatMap((s) => [-0.75, 0.75].map((d) => ({ s: s + d, w: 1.1, y: 2, h: 3.9, rise: 1, arc: c.arc })))
    pierced(c.brick, wall, [w0, w1], [c.foot, low], list, BRICK)
    list.forEach((o) => window(wall, o, { bars: [1, 4], steps: 2 }))
    for (let k = 0; k <= 3; k++) c.brick.box(wall, Math.max(w0, w0 + k * 4.4 - 0.35), Math.min(w1, w0 + k * 4.4 + 0.35), c.foot, low - 0.7, 0, 0.35, BRICK)
    frieze(c, wall, w0, w1, low - 0.75)
    const run = Math.abs(inner - t) + 0.4
    const sign = Math.sign(t - inner)
    const l = Math.hypot(run, top - low)
    ctx.roof.poly([f.at(w0 - 0.2, t + sign * 0.4, low - 0.1), f.at(w1, t + sign * 0.4, low - 0.1), f.at(w1, inner, top), f.at(w0 - 0.2, inner, top)], f.direction(0, (sign * (top - low)) / l, run / l), SLATE)
    // The aisle is wider than the choir, and its east end shows beside it.
    const roofAt = (at) => top - ((top - low + 0.1) * Math.abs(at - inner)) / run
    pierced(c.brick, f.east(w1), sign < 0 ? [0, CHOIR.south] : [CHOIR.north, 31.1], [c.foot, roofAt], [], BRICK)
    // The nave wall above the aisle roof.
    const high = sign < 0 ? f.south(inner) : f.north(inner)
    const upper = [51.4, 56.6].map((s) => ({ s, w: 1.7, y: 17, h: 1.7, rise: 1.2, arc: c.arc }))
    pierced(c.brick, high, [w0, w1], [top - 0.3, 21.8], upper, BRICK)
    for (const o of upper) {
      const p = stepped(ctx.plaster, high, o, WHITE, { steps: 1, inset: 0.2, depth: 0.25 })
      glazing(ctx, p.wall, p.o, 0.04, c.random(), { bars: [1, 2], frame: near })
    }
    frieze(c, high, w0, w1, 21)
    if (near) for (const s of [51, 56.5]) dormer(c, s, t - sign * 4, low + ((top - low) * 4.4) / run - 0.2, sign)
    const face = sign < 0 ? f.south(t) : f.north(t)
    if (sign < 0) entrance(c, face)
  }

  // Choir: three straight bays and an apse with five sides.
  const { from, to, south, north, radius } = CHOIR
  const apse = [...Array(6)].map((_, k) => {
    const a = -Math.PI / 2 + (k * Math.PI) / 5
    return [to + Math.cos(a) * radius, MIDDLE + Math.sin(a) * radius]
  })
  const corners = [[from, south], ...[1, 2].map((k) => [from + ((to - from) * k) / 3, south]), ...apse, ...[2, 1].map((k) => [from + ((to - from) * k) / 3, north]), [from, north]]
  const plan = corners.map(([s, t]) => f.point(s, t)).reverse()
  for (let i = 0; i < plan.length; i++) {
    const e = edge(plan, i)
    if (i === plan.length - 1) continue
    const wall = wallFrame(e.a, e.dir, e.normal, f.base)
    choirBay(c, wall, e.length)
    if (i > 0) buttress(c, plan, i)
  }
  // The end wall that stands above the lower west part.
  pierced(c.brick, f.west(from), [south, north], [c.foot, slope], [], BRICK, [MIDDLE])

  roofs(c, apse)
  ctx.colliders.push({ ring: [...f.ring(w0, w1, 0, 31.1)] }, { ring: plan })
}

/** One bay: a tall white recess with a big window above and a small one below. */
function choirBay(c, wall, length) {
  const { ctx, near } = c
  const s = length / 2
  const recess = { s, w: Math.min(4, length - 2.9), y: 1.5, h: 11.6, rise: 3.2, arc: c.arc }
  pierced(c.brick, wall, [0, length], [c.foot, EAVE], [recess], BRICK)
  reveal(ctx.plaster, wall, recess, 0.7, WHITE)
  const back = shifted(wall, -0.7)
  const upper = { s, w: recess.w * 0.68, y: 7.4, h: 5.3, rise: 2.4, arc: c.arc }
  const lower = { s, w: recess.w * 0.68, y: 1.9, h: 2.1, rise: 1.5, arc: c.arc }
  // White masonry fills the whole back of the recess around both windows.
  pierced(ctx.plaster, back, [s - recess.w / 2, s + recess.w / 2], [recess.y, (at) => topAt(recess, at)], [lower, upper], WHITE, outline(recess).map((p) => p[0]))
  for (const [o, bars] of [[upper, [3, 9]], [lower, [3, 5]]]) {
    reveal(ctx.plaster, back, o, 0.2, WHITE)
    glazing(ctx, shifted(back, -0.2), o, o === upper ? 0.1 : 0.55, c.random(), { bars, frame: near })
  }
  if (near) {
    snowOn(ctx, wall, s - recess.w / 2, s + recess.w / 2, 1.5, -0.6, 0, 0.06)
    for (let k = 0; k < 5; k++) infill(ctx.plaster, shifted(back, 0.03), { s: s + (k - 2) * 0.5, w: 0.36, y: 6.1, h: 0.3, rise: 0.3, arc: 4 }, rgb('#a9a090'))
  }
  frieze(c, wall, 0, length, EAVE - 1.5)
  // Floodlights on the ground make the recesses glow in the evening.
  const [x, y, z] = wall.at(s, 1.9, 1.5)
  ctx.field.add(x, y, z, '#ffd9a4', 9, 9)
  const [hx, hy, hz] = wall.at(s, 8.5, 1.9)
  ctx.field.add(hx, hy, hz, '#ffd9a4', 10, 9)
}

function buttress(c, plan, i) {
  const { ctx } = c
  const [p, q] = [edge(plan, i - 1).normal, edge(plan, i).normal]
  const l = Math.hypot(p[0] + q[0], p[1] + q[1])
  const n = [(p[0] + q[0]) / l, (p[1] + q[1]) / l]
  const wall = wallFrame(plan[i], [-n[1], n[0]], n, c.f.base)
  const stages = [[c.foot, 5.4, 1.9], [5.4, 10.6, 1.45], [10.6, 14.6, 1.0]]
  for (const [y0, y1, d] of c.near ? stages : [[c.foot, 14.6, 1.45]]) {
    c.brick.box(wall, -0.62, 0.62, y0, y1, -0.4, d, BRICK)
    cap(c, wall, -0.67, 0.67, y1, d + 0.05, 0.75)
  }
  c.brick.box(wall, -0.62, 0.62, 14.6, EAVE - 1.5, -0.4, 0.3, BRICK)
  ctx.colliders.push({ ring: [wall.at(-0.62, 0, 1.9), wall.at(0.62, 0, 1.9), wall.at(0.62, 0, -0.4), wall.at(-0.62, 0, -0.4)].map(([x, , z]) => [x, z]) })
}

/** Light band under the eaves with a row of small arches. */
function frieze(c, wall, s0, s1, y) {
  const { ctx } = c
  if (c.near) {
    ctx.plaster.box(wall, s0, s1, y, y + 0.55, 0, 0.03, rgb('#cdb79a'))
    for (let s = s0 + 0.25; s < s1 - 0.1; s += 0.55) c.brick.box(wall, s, s + 0.2, y, y + 0.55, 0.03, 0.1, BRICK)
  }
  if (c.near) c.brick.box(wall, s0, s1, y + 0.55, y + 0.8, 0, 0.18, DARK)
  c.brick.box(wall, s0, s1, y + 1.15, y + 1.45, 0, 0.3, BRICK)
}

function dormer(c, s, t, y, sign) {
  const { ctx, f } = c
  const wall = sign < 0 ? f.south(t) : f.north(t)
  const o = { s, w: 0.8, y: y + 0.25, h: 0.6, rise: 0.4, arc: 6 }
  pierced(ctx.plaster, shifted(wall, 1.2), [s - 0.65, s + 0.65], [y, y + 1.5], [o], WHITE)
  glazing(ctx, shifted(wall, 1.15), o, 0.5, 0.3, { bars: [1, 1] })
  for (const side of [-0.65, 0.65]) ctx.plaster.poly([wall.at(s + side, y, 1.2), wall.at(s + side, y + 1.5, 1.2), wall.at(s + side, y + 1.5, -1), wall.at(s + side, y, -1)], [wall.r[0] * Math.sign(side), 0, wall.r[1] * Math.sign(side)], WHITE)
  ctx.snow.box(wall, s - 0.8, s + 0.8, y + 1.5, y + 1.62, -1.2, 1.35, SNOW)
}

/** Door of the museum on the south side, with two dark blue banners. */
function entrance(c, wall) {
  const { ctx } = c
  ctx.wood.box(wall, 53.4, 55, c.foot, 2.7, 0, 0.06, rgb('#3a2c24'))
  ctx.plaster.box(wall, 53, 55.4, c.foot, 0.12, 0, 1.2, STONE, { topColour: SNOW })
  if (c.near) for (const s of [52.1, 56.3]) {
    ctx.metal.box(wall, s - 0.03, s + 0.03, 6.3, 6.36, 0, 1.1, rgb('#22252a'))
    const p = (d, y) => wall.at(s, y, d)
    for (const side of [-1, 1]) ctx.fabric.poly([p(0.25, 3.5), p(1.05, 3.5), p(1.05, 6.3), p(0.25, 6.3)], [wall.r[0] * side, 0, wall.r[1] * side], rgb('#1f3564'))
  }
}

function roofs(c, apse) {
  const { ctx, f, near } = c
  const [w0, hip, end] = [NAVE.to - 0.3, 51.6, 81]
  const { from, to } = CHOIR
  const [k, l] = [0.6, Math.hypot(1, 0.6)]
  for (const sign of [-1, 1]) {
    const [inner, outer] = [sign < 0 ? 8.2 : 22.9, sign < 0 ? CHOIR.south - 0.45 : CHOIR.north + 0.45]
    const n = f.direction(0, (sign * k) / l, 1 / l)
    const y = (t) => slope(t) + 0.05
    ctx.roof.poly([f.at(w0, inner, y(inner)), f.at(from, inner, y(inner)), f.at(from, MIDDLE, y(MIDDLE)), f.at(hip, MIDDLE, y(MIDDLE))], n, SLATE)
    ctx.roof.poly([f.at(from - 0.2, outer, y(outer)), f.at(to, outer, y(outer)), f.at(end, MIDDLE, y(MIDDLE)), f.at(from - 0.2, MIDDLE, y(MIDDLE))], n, SLATE)
    for (const [t, a, b] of [[inner, w0, from], [outer, from - 0.2, to]]) ctx.metal.box(sign < 0 ? f.south(t) : f.north(t), a, b, y(t) - 0.14, y(t) + 0.04, -0.05, 0.08, SLATE)
  }
  const drop = RIDGE - slope(8.2)
  const m = Math.hypot(drop, hip - w0)
  ctx.roof.poly([f.at(w0, 8.2, slope(8.2) + 0.05), f.at(w0, 22.9, slope(22.9) + 0.05), f.at(hip, MIDDLE, RIDGE + 0.05)], f.direction(-drop / m, 0, (hip - w0) / m), SLATE)
  for (let i = 1; i < apse.length; i++) {
    const grow = ([s, t]) => [to + (s - to) * 1.035, MIDDLE + (t - MIDDLE) * 1.035]
    const [p, q] = [grow(apse[i - 1]), grow(apse[i])]
    const a = -Math.PI / 2 + ((i - 0.5) * Math.PI) / 5
    const y = slope(CHOIR.south - 0.45) + 0.05
    const run = 12.8
    const h = Math.hypot(run, RIDGE - y)
    ctx.roof.poly([f.at(...p, y), f.at(...q, y), f.at(end, MIDDLE, RIDGE + 0.05)], f.direction((Math.cos(a) * (RIDGE - y)) / h, (Math.sin(a) * (RIDGE - y)) / h, run / h), SLATE)
  }
  // Chimneys, and the small turret with a pointed roof on the ridge.
  for (const [s, t] of [[64, 11], [66.5, 20], [74, 12.5]]) {
    block(c.brick, f, [s - 0.5, s + 0.5], [t - 0.4, t + 0.4], [slope(t) - 1, RIDGE + 1.4], BRICK)
    block(ctx.snow, f, [s - 0.58, s + 0.58], [t - 0.48, t + 0.48], [RIDGE + 1.4, RIDGE + 1.52], SNOW)
  }
  if (!near) return
  const at = new THREE.Matrix4().makeTranslation(...f.at(54, MIDDLE, RIDGE + 0.5))
  ctx.wood.add(new THREE.BoxGeometry(0.9, 1.6, 0.9), at, rgb('#5a4636'))
  ctx.metal.add(new THREE.ConeGeometry(0.95, 1.6, 4).rotateY(Math.PI / 4 - ANGLE).translate(0, 1.6, 0), at, SLATE)
}

/**
 * "Koit ja Hämarik" (dawn and dusk): dusk blue lies on the upper walls and dawn
 * amber on the lower ones. The real work changes slowly. Here it is still and soft.
 */
function lights({ ctx, f }) {
  const [DUSK, VIOLET, AMBER, ROSE] = ['#6a63ff', '#a45cf0', '#ff9a45', '#ff8f70']
  const add = (s, t, y, colour, power, radius) => {
    const [x, h, z] = f.at(s, t, y)
    ctx.field.add(x, h, z, colour, power, radius)
  }
  for (const t of [3.5, 10, 16.6, 22.5, 29]) {
    add(-4.4, t, 3.2, AMBER, 15, 12)
    add(-4.6, t, 14, DUSK, 46, 14)
  }
  for (const s of [4, 10.5]) {
    add(s, -4.4, 3.2, AMBER, 11, 12)
    add(s, -4.4, 14, DUSK, 32, 14)
    add(s, WIDE + 4.4, 13, DUSK, 26, 14)
  }
  add(7, 16.7, 4, ROSE, 9, 11)
  add(7, 16.7, 14, VIOLET, 20, 13)
  for (let k = 0; k < 6; k++) {
    const s = NAVE.from + NAVE.bay * (k + 0.5)
    add(s, 16.6, 3.4, k % 2 ? AMBER : ROSE, 12, 12)
    add(s, 16.6, 12, k % 3 ? VIOLET : DUSK, 26, 12)
    if (k % 2 === 0) {
      add(s, 7, 3, AMBER, 7, 10)
      add(s, 26, 3, AMBER, 7, 10)
    }
  }
}
