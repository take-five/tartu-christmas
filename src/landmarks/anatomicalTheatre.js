import * as THREE from 'three'
import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { offset } from '../geo/polygon.js'
import { rng } from '../random.js'
import { bays, chimney, cornice, course, facade, footing, hipRoof, lid, ngon, rustic, side, skirt, slope, verge, wound } from './classic.js'
import { axes, block, pierced, reveal, snowOn } from './gothic.js'

const CREAM = rgb('#e2d9c8')
const STONE = rgb('#c3bcaf')
const WHITE = rgb('#ebe7dd')
const BROWN = rgb('#6d4038')
const ROOF = rgb('#7d8fa1')
const URN = rgb('#2b2a2a')
const SNOW = rgb('#c9d2e0')

const [FLOOR, EAVES, RIDGE] = [4.2, 9.1, 11.4]
const CENTRE = [-293.3, 229.3]
const RADIUS = 7

// Cross-sections of the curved wings: a point on the court side and one on the outer side.
const WINGS = [
  [[[-309.8, 198], [-319.8, 198]], [[-310.3, 208.7], [-319.6, 208.6]], [[-308.3, 214.7], [-316.8, 216]], [[-304.3, 220.4], [-310.7, 226]], [[-300.2, 224.4], [-305, 233.8]], [[-297, 226], [-298, 235.2]]],
  [[[-287.5, 226.4], [-288, 237]], [[-279.5, 225.8], [-280, 236.5]], [[-273.4, 222.6], [-269.8, 230.5]], [[-269.4, 217.8], [-260.4, 222]], [[-266.7, 213.3], [-256.3, 215.6]], [[-265.5, 206], [-254.8, 207]]],
]
const BLOCKS = [
  [[-299.9, 185.2], [-316.9, 181.5], [-320.3, 196.9], [-303.2, 200.7]],
  [[-251.5, 196.7], [-268.6, 192.8], [-272, 207.8], [-254.9, 211.7]],
]
const ANNEX = [[-314.2, 220.4], [-322.4, 223.8], [-327, 211.2], [-319.4, 208.6]]

export const ids = [30221752]

export function build(ctx, site) {
  const random = rng(site.id)
  const { base } = footing(site, [...WINGS.flat().map((p) => p[0]), ...BLOCKS[0], ...BLOCKS[1]])
  const foot = Math.min(...site.ring.map(([x, z]) => site.ground(x, z))) - 0.4 - base
  const look = { colour: CREAM, frame: BROWN, trim: WHITE, lit: 0.22, near: !site.far, random }
  for (const sections of WINGS) wing(ctx, sections, base, foot, look)
  for (const ring of BLOCKS) endBlock(ctx, wound(ring), base, foot, look)
  const annex = wound(ANNEX)
  storeys(ctx, annex, base, foot, 9.3, look, [1, 2, 3])
  // This side is close to the wing and has no windows.
  const inner = side(annex, 0, base)
  pierced(ctx.plaster, inner, [0, inner.length], [foot, 9.4], [], CREAM)
  lid(ctx.snow, offset(annex, 0.45), base + 9.36, SNOW)
  cornice(ctx, annex, base + 9.35, WHITE, { near: look.near })
  ctx.colliders.push({ ring: annex })
  rotunda(ctx, base, foot, look)
}

/** Ground floor of cut stone and a plain upper floor, on the given edges. */
function storeys(ctx, ring, base, foot, eaves, look, edges) {
  for (const i of edges) wallWithFloors(ctx, side(ring, i, base), foot, eaves, look)
}

function wallWithFloors(ctx, wall, foot, eaves, look, spacing = 3) {
  const at = bays(wall.length, Math.max(1, Math.round(wall.length / spacing)), 0.4)
  const ground = at.map((s) => ({ s, w: 1.15, y: 1.35, h: 1.85 }))
  const upper = at.map((s) => ({ s, w: 1.15, y: FLOOR + 1.35, h: 2 }))
  facade(ctx, wall, [0, wall.length], [foot, FLOOR], ground, { ...look, colour: STONE })
  facade(ctx, wall, [0, wall.length], [FLOOR, eaves], upper, look)
  if (look.near) rustic(ctx, wall, [0, wall.length], [0.6, FLOOR - 0.1], ground.map((o) => ({ ...o, w: o.w + 0.4, y: o.y - 0.2, h: o.h + 0.4 })), STONE, 0.72)
}

function wing(ctx, sections, base, foot, look) {
  const y = (v) => base + v
  for (let k = 1; k < sections.length; k++) {
    const [[a, d], [b, c]] = [sections[k - 1], sections[k]]
    const ring = wound([a, b, c, d])
    const first = ring.findIndex((p, i) => [p, ring[(i + 1) % 4]].every((q) => q === a || q === b))
    const outer = (first + 2) % 4
    for (const i of [first, outer]) wallWithFloors(ctx, side(ring, i, base), foot, EAVES, look)
    const skip = (i) => i !== first && i !== outer
    cornice(ctx, ring, y(EAVES), WHITE, { near: look.near, skip })
    course(ctx, ring, y(FLOOR - 0.1), 0.22, 0.09, WHITE, skip)
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
    const [m, n] = [mid(a, d), mid(b, c)]
    const out = (p, from) => [p[0] + (p[0] - from[0]) * 0.1, p[1] + (p[1] - from[1]) * 0.1]
    const p = ([x, z], h) => [x, y(h), z]
    slope(ctx.roof, [p(out(a, m), EAVES), p(out(b, n), EAVES), p(n, RIDGE), p(m, RIDGE)], ROOF)
    slope(ctx.roof, [p(out(d, m), EAVES), p(out(c, n), EAVES), p(n, RIDGE), p(m, RIDGE)], ROOF)
    if (k === 2 || k === 4) chimney(ctx, m, y(RIDGE - 0.6), y(RIDGE + 0.9), WHITE)
    ctx.colliders.push({ ring })
  }
  // The rotunda is narrower than the wings, and their ends show beside it.
  for (const [k, next] of [[0, 1], [sections.length - 1, sections.length - 2]]) {
    const [p, q] = sections[k]
    const length = Math.hypot(q[0] - p[0], q[1] - p[1])
    const r = [(q[0] - p[0]) / length, (q[1] - p[1]) / length]
    const away = (sections[next][0][0] - p[0]) * r[1] - (sections[next][0][1] - p[1]) * r[0] > 0 ? -1 : 1
    const wall = wallFrame(p, r, [r[1] * away, -r[0] * away], base)
    pierced(ctx.plaster, wall, [0, length], [foot, (s) => RIDGE - ((RIDGE - EAVES) * Math.abs(s - length / 2) * 2) / length], [], CREAM, [length / 2])
  }
}

/** Larger block at the end of a wing. Its gables look to the east and to the west. */
function endBlock(ctx, ring, base, foot, look) {
  const [eaves, rise] = [9.7, 2.5]
  // Edges 0 and 2 must run along the ridge.
  const long = Math.abs(side(ring, 0, base).r[0]) > 0.8 ? ring : [...ring.slice(1), ring[0]]
  for (let i = 0; i < 4; i++) {
    const wall = side(long, i, base)
    wallWithFloors(ctx, wall, foot, eaves, look, 3.3)
    if (i % 2 === 0) continue
    const m = wall.length / 2
    const vent = { s: m, w: 1.1, y: eaves + 0.5, h: 0.6, rise: 0.5 }
    facade(ctx, wall, [0, wall.length], [eaves, (s) => eaves + rise * (1 - Math.abs(s - m) / m)], [vent], { ...look, breaks: [m] })
    for (const s of [-0.4, wall.length + 0.4]) verge(ctx, wall, [s, eaves - 0.1], [m, eaves + rise - 0.05], WHITE)
  }
  cornice(ctx, long, base + eaves, WHITE, { near: look.near })
  course(ctx, long, base + FLOOR - 0.1, 0.24, 0.1, WHITE)
  hipRoof(ctx, long, base + eaves + 0.05, rise + 0.2, ROOF, { hips: [0, 0] })
  const [a, b, c, d] = long
  for (const t of [0.3, 0.7]) chimney(ctx, [(a[0] * (1 - t) + b[0] * t + d[0] * (1 - t) + c[0] * t) / 2, (a[1] * (1 - t) + b[1] * t + d[1] * (1 - t) + c[1] * t) / 2], base + eaves + 2, base + eaves + 3.6, WHITE)
  ctx.colliders.push({ ring: long })
}

function rotunda(ctx, base, foot, look) {
  const { near } = look
  const y = (v) => base + v
  // North in these axes looks at the court.
  const f = axes(CENTRE, 0.2116, base)
  const [n, top] = [24, 12.2]
  const ring = ngon(CENTRE, RADIUS, n, 0.2116)
  for (let i = 0; i < n; i++) {
    const wall = side(ring, i, base)
    const s = wall.length / 2
    const openings = i % 3 === 1 ? [{ s, w: 1.05, y: 5.4, h: 2.7 }, { s, w: 1.05, y: 9.1, h: 1.2, bars: [1, 1] }] : []
    facade(ctx, wall, [0, wall.length], [foot, top], openings, look)
  }
  course(ctx, ring, y(4.4), 0.2, 0.1, WHITE)
  course(ctx, ring, y(10.9), 0.16, 0.08, WHITE)
  cornice(ctx, ring, y(top), WHITE, { near, out: 0.5, high: 0.7 })

  const steps = near ? 8 : 4
  const [rise, wide] = [4.6, RADIUS + 0.5]
  const dome = (k) => [ngon(CENTRE, Math.max(1.3, wide * Math.cos((k / steps) * 1.38)), n, 0.2116), y(top + (rise * Math.sin((k / steps) * 1.38)) / Math.sin(1.38))]
  for (let k = 0; k < steps; k++) skirt(ctx.roof, ...dome(k), ...dome(k + 1), ROOF)
  const lantern = ngon(CENTRE, 1.35, near ? 12 : 8)
  for (let i = 0; i < lantern.length; i++) {
    const wall = side(lantern, i, base)
    ctx.window.poly([wall.at(0, 16.6), wall.at(wall.length, 16.6), wall.at(wall.length, 17.6), wall.at(0, 17.6)], [wall.n[0], 0, wall.n[1]], [1, 1, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], [wall.length, 1, 0.5, 0])
    if (near) ctx.paint.box(wall, -0.05, 0.05, 16.6, 17.6, 0, 0.05, WHITE)
  }
  const brim = ngon(CENTRE, 1.75, near ? 20 : 8)
  skirt(ctx.plaster, lantern.length === brim.length ? lantern : brim, y(17.55), brim, y(17.75), WHITE)
  lid(ctx.plaster, brim, y(17.55), WHITE, -1)
  lid(ctx.snow, brim, y(17.78), SNOW)
  ctx.metal.add(new THREE.CylinderGeometry(0.04, 0.05, 1.6, 5), new THREE.Matrix4().makeTranslation(CENTRE[0], y(18.5), CENTRE[1]), URN)

  // Tall middle part with pilasters and a pediment.
  const front = RADIUS + 0.35
  const wall = f.north(front)
  const [half, peak] = [3.5, 2]
  facade(ctx, wall, [-half, half], [4, (s) => top + peak * (1 - Math.abs(s) / half)], [{ s: 0, w: 1.5, y: 5.6, h: 3 }, { s: 0, w: 1.5, y: 9.3, h: 1.2, bars: [1, 1] }], { ...look, breaks: [0] })
  for (const s of [-half, half]) facade(ctx, s < 0 ? f.west(s) : f.east(s), [3.5, front], [4, top], [], look)
  for (const s of [-1.75, 1.75]) {
    ctx.plaster.box(wall, s - 0.42, s + 0.42, 4.5, 10.8, 0, 0.16, WHITE)
    ctx.plaster.box(wall, s - 0.55, s + 0.55, 10.8, 11.05, 0, 0.24, WHITE)
  }
  ctx.plaster.box(wall, -half - 0.1, half + 0.1, 11.05, 11.25, 0, 0.14, WHITE)
  ctx.plaster.box(wall, -half - 0.35, half + 0.35, top - 0.25, top + 0.05, 0, 0.4, WHITE)
  for (const s of [-1, 1]) {
    verge(ctx, wall, [s * (half + 0.4), top - 0.12], [0, top + peak + 0.05], WHITE)
    slope(ctx.roof, [f.at(s * (half + 0.4), front + 0.42, top + 0.2), f.at(0, front + 0.42, top + peak + 0.4), f.at(0, 2, top + peak + 0.4), f.at(s * (half + 0.4), 3, top + 0.2)], ROOF)
  }

  // Low rusticated base with the entrance between two piers, and an urn on each pier.
  const low = f.north(8.1)
  const windows = [-5, 5].map((s) => ({ s, w: 1.3, y: 1.3, h: 1.9 }))
  facade(ctx, low, [-7.4, 7.4], [foot, 4.1], [...windows, { s: 0, w: 1.9, y: 0.25, h: 2.5, door: rgb('#76716d') }], { ...look, colour: STONE })
  for (const s of [-7.4, 7.4]) facade(ctx, s < 0 ? f.west(s) : f.east(s), [0, 8.1], [foot, 4.1], [], { ...look, colour: STONE })
  if (near) for (const [a, b] of [[-7.35, -6.2], [6.2, 7.35]]) rustic(ctx, low, [a, b], [0.5, 4], [], STONE)
  slope(ctx.roof, [f.at(-7.6, 8.3, 4.1), f.at(7.6, 8.3, 4.1), f.at(7.6, 3, 4.5), f.at(-7.6, 3, 4.5)], ROOF)
  const arch = { s: 0, w: 2, y: 0, h: 3, rise: 1, arc: near ? 12 : 6 }
  const pier = f.north(9.1)
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [-2.7, -1] : [1, 2.7]
    block(ctx.plaster, f, [a, b], [8, 9.1], [foot, 4.9], STONE)
    if (near) rustic(ctx, pier, [a, b], [0.5, 4.3], [], STONE)
    ctx.plaster.box(pier, a - 0.1, b + 0.1, 4.75, 4.95, -1.1, 0.12, WHITE)
    snowOn(ctx, pier, a - 0.08, b + 0.08, 4.95, -1.05, 0.1, 0.07)
    urn(ctx, f.at(s * 1.85, 8.6, 5), near)
  }
  // The arch between the piers.
  const spandrel = Array.from({ length: 13 }, (_, k) => {
    const a = Math.PI * (1 - k / 12)
    return [Math.cos(a), 3 + Math.sin(a)]
  })
  for (let k = 1; k < spandrel.length; k++) {
    const [p, q] = [spandrel[k - 1], spandrel[k]]
    ctx.plaster.poly([pier.at(...p), pier.at(...q), pier.at(q[0], 4.9), pier.at(p[0], 4.9)], [pier.n[0], 0, pier.n[1]], STONE)
  }
  reveal(ctx.plaster, pier, { ...arch, y: 0.01 }, 1, STONE, { sill: false })
  snowOn(ctx, pier, -1, 1, 4.9, -1, 0.05, 0.08)

  const lamp = f.at(0, 8.75, 3.35)
  ctx.glow.add(new THREE.CylinderGeometry(0.12, 0.08, 0.3, 6), new THREE.Matrix4().makeTranslation(...lamp), [6, 3.7, 1.7])
  ctx.field.add(...f.at(0, 9.3, 3), '#ffc98a', 11, 9)
  for (const s of [-6, 6]) ctx.field.add(...f.at(s, 12.5, 3.2), '#ffd6a0', 13, 13)
  ctx.colliders.push({ ring }, { ring: wound(f.ring(-7.4, 7.4, 0, 8.1)) }, { ring: wound(f.ring(-2.7, -1, 8, 9.1)) }, { ring: wound(f.ring(1, 2.7, 8, 9.1)) })
}

/** Dark iron urn with a cloth over it. */
function urn(ctx, [x, y, z], near) {
  const profile = [[0.02, 0], [0.3, 0], [0.3, 0.12], [0.12, 0.28], [0.12, 0.4], [0.34, 0.75], [0.42, 1.1], [0.36, 1.4], [0.24, 1.5], [0.3, 1.58], [0.14, 1.8], [0.06, 1.9], [0.09, 2], [0.01, 2.08]]
  ctx.metal.add(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), near ? 14 : 6), new THREE.Matrix4().makeTranslation(x, y, z), URN)
}
