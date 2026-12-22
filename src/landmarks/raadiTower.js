import * as THREE from 'three'
import { SNOW } from '../city/building.js'
import { ROOF, SURFACE, surfaceValue } from '../city/wallSurfaces.js'
import { rgb } from '../geo/MeshBuilder.js'
import { offset } from '../geo/polygon.js'
import { rng } from '../random.js'
import { finial, wallsOf } from './masonry.js'
import { lid, skirt, slope } from './classic.js'
import { face, pane } from './parts/building.js'
import { fieldStones } from './parts/fieldStones.js'

// Old water tower in Raadi park: field stones below, red brick above, and a glass room under a tin roof.
export const ids = [712398]

const STONES = rgb('#9c9083')
const BRICK = rgb('#c8714c')
const LIMED = rgb('#c79a7c')
const STEEL = rgb('#8d979b')
const TIN = rgb('#7f97a6')
const IRON = rgb('#1c1c1d')
const DOOR = rgb('#aeb9ba')

/** Heights above the ground. The roof and its eaves are from the 3D building model. */
const LEVEL = { stones: 3.1, brick: 11.7, floor: 11.85, room: 14.2, eaves: 14.35, top: 17.7 }
const LANDINGS = [3.4, 6.25, 9.1]
/** Stairs hang on the wall towards the manor. */
const STAIRS = 1

export function build(ctx, site) {
  const { far, ground } = site
  const random = rng(site.id)
  const base = Math.max(...site.ring.map(([x, z]) => ground(x, z)))
  const ring = offset(site.ring, -0.1)
  const y = (h) => base + h
  const foot = offset(ring, 0.16)
  ctx.colliders.push({ ring: foot })

  ctx.plaster.surface = surfaceValue(SURFACE.roughcast, 0.4)
  skirt(ctx.plaster, foot, y(-0.8), foot, y(LEVEL.stones), STONES)
  lid(ctx.snow, foot, y(LEVEL.stones), SNOW)
  const stones = rng(site.id + 1)
  if (!far) for (const wall of wallsOf(foot, base)) fieldStones(ctx.plaster, wall, [0, wall.length], [-0.3, LEVEL.stones], stones)
  ctx.plaster.surface = surfaceValue(SURFACE.brick, 0.5)
  skirt(ctx.plaster, ring, y(LEVEL.stones), ring, y(LEVEL.brick), BRICK)
  const walls = wallsOf(ring, base)
  // Trace of the roof of a house that once stood against the tower.
  const old = walls[(STAIRS + 1) % 4]
  ctx.plaster.poly([[0.15, LEVEL.stones], [old.length - 0.4, LEVEL.stones], [old.length * 0.3, 7]].map(([s, h]) => old.at(s, h, 0.012)), [old.n[0], 0, old.n[1]], LIMED)
  ctx.plaster.surface = 0

  if (!far) for (const wall of walls) for (const h of [3.7, 6.3, 9.2]) for (const s of [0.5, wall.length - 0.5]) for (const k of [-1, 1]) {
    ctx.metal.poly([[-0.05, -0.32], [0.05, -0.32], [0.05, 0.32], [-0.05, 0.32]].map(([a, b]) => wall.at(s + a + k * b * 0.3, h + b, 0.03)), [wall.n[0], 0, wall.n[1]], IRON)
  }

  balcony()
  room()
  roof()
  stairs(walls[STAIRS])

  function rail(frame, [s0, y0], [s1, y1], d) {
    const n = Math.max(1, Math.round(Math.abs(s1 - s0) / (far ? 9 : 1)))
    const bar = (a, b, thick) => {
      for (const f of [1, -1]) ctx.metal.poly([frame.at(a[0], a[1] - thick, d), frame.at(b[0], b[1] - thick, d), frame.at(b[0], b[1] + thick, d), frame.at(a[0], a[1] + thick, d)], [frame.n[0] * f, 0, frame.n[1] * f], STEEL)
    }
    for (const h of far ? [1.05] : [0.3, 0.55, 0.8, 1.05]) bar([s0, y0 + h], [s1, y1 + h], h > 1 ? 0.035 : 0.015)
    for (let k = 0; k <= n; k++) {
      const [s, h] = [s0 + ((s1 - s0) * k) / n, y0 + ((y1 - y0) * k) / n]
      ctx.metal.box(frame, s - 0.025, s + 0.025, h, h + 1.05, d - 0.025, d + 0.025, STEEL, { back: true })
    }
  }

  function balcony() {
    const edge = offset(ring, 0.7)
    skirt(ctx.metal, edge, y(LEVEL.brick), edge, y(LEVEL.floor), STEEL)
    lid(ctx.metal, edge, y(LEVEL.brick), STEEL, -1)
    lid(ctx.snow, edge, y(LEVEL.floor), SNOW)
    for (const wall of wallsOf(offset(ring, 0.64), base)) rail(wall, [0, LEVEL.floor], [wall.length, LEVEL.floor], 0)
  }

  function room() {
    const inner = offset(ring, -0.55)
    for (const wall of wallsOf(inner, base)) {
      const [seed, light] = [0.86, 0.35 + random() * 0.1]
      face(ctx.metal, wall, 0, wall.length, LEVEL.floor, LEVEL.floor + 0.45, STEEL)
      pane(ctx, wall, 0, wall.length / 2, LEVEL.floor + 0.45, LEVEL.room, seed, light)
      pane(ctx, wall, wall.length / 2, wall.length, LEVEL.floor + 0.45, LEVEL.room, seed, light)
      if (far) continue
      for (let k = 0; k <= 8; k++) {
        const s = (wall.length * k) / 8
        const t = k % 4 ? 0.02 : 0.07
        ctx.metal.box(wall, s - t, s + t, LEVEL.floor + 0.4, LEVEL.room, 0, 0.05, STEEL)
      }
      for (const h of [12.9, 13.55]) ctx.metal.box(wall, 0, wall.length, h, h + 0.04, 0, 0.04, STEEL)
    }
    const [x, z] = middle(ring)
    ctx.field.add(x, y(13.4), z, '#ffe0ad', 14, 11)
  }

  function roof() {
    ctx.roof.surface = surfaceValue(ROOF.tin, 0.6)
    const eave = offset(ring, 0.95)
    const [x, z] = middle(ring)
    const p = ([a, b], h) => [a, y(h), b]
    eave.forEach((a, i) => slope(ctx.roof, [p(a, LEVEL.eaves), p(eave[(i + 1) % 4], LEVEL.eaves), [x, y(LEVEL.top), z]], TIN))
    skirt(ctx.paint, eave, y(LEVEL.eaves - 0.16), eave, y(LEVEL.eaves), STEEL)
    lid(ctx.paint, eave, y(LEVEL.eaves - 0.16), rgb('#9a968c'), -1)
    if (far) return
    finial(ctx, x, y(LEVEL.top) + 0.5, z, 0.16, 0)
    ctx.metal.add(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 5), new THREE.Matrix4().makeTranslation(x, y(LEVEL.top) + 0.75, z), IRON)
    const vane = walls[0]
    for (const f of [1, -1]) ctx.metal.poly([[0, 1.3], [0.6, 1.35], [0.75, 1.5], [0.6, 1.65], [0, 1.6]].map(([s, h]) => [x + vane.r[0] * s, y(LEVEL.top) + h, z + vane.r[1] * s]), [vane.n[0] * f, 0, vane.n[1] * f], IRON)
  }

  /** Two flights between the doors, with a platform beyond the corner of the tower. */
  function stairs(wall) {
    const [near, away] = [[0.9, 2.5], [wall.length - 0.7, wall.length + 0.5]]
    const platform = ([a, b], h, d0, d1) => {
      ctx.metal.box(wall, a, b, h - 0.1, h, d0, d1, STEEL, { back: true })
      ctx.snow.poly([wall.at(a, h + 0.01, d0), wall.at(b, h + 0.01, d0), wall.at(b, h + 0.01, d1), wall.at(a, h + 0.01, d1)], [0, 1, 0], SNOW)
    }
    const flight = ([s0, y0], [s1, y1], d0, d1) => {
      const quad = (lift) => [wall.at(s0, y0 + lift, d0), wall.at(s1, y1 + lift, d0), wall.at(s1, y1 + lift, d1), wall.at(s0, y0 + lift, d1)]
      slope(ctx.metal, quad(-0.18), STEEL, -1)
      slope(ctx.metal, quad(0), STEEL)
      for (const d of [d0, d1]) for (const f of [1, -1]) ctx.metal.poly([wall.at(s0, y0 - 0.18, d), wall.at(s1, y1 - 0.18, d), wall.at(s1, y1 + 0.04, d), wall.at(s0, y0 + 0.04, d)], [wall.n[0] * f, 0, wall.n[1] * f], STEEL)
      const n = Math.round((y1 - y0) / 0.18)
      if (!far) for (let k = 1; k < n; k++) {
        const [s, h] = [s0 + ((s1 - s0) * k) / n, y0 + ((y1 - y0) * k) / n]
        ctx.snow.poly([wall.at(s - 0.08, h + 0.03, d0 + 0.05), wall.at(s + 0.08, h + 0.03, d0 + 0.05), wall.at(s + 0.08, h + 0.03, d1 - 0.05), wall.at(s - 0.08, h + 0.03, d1 - 0.05)], [0, 1, 0], SNOW)
      }
      rail(wall, [s0, y0], [s1, y1], d1)
    }
    let from = 0
    for (const h of LANDINGS) {
      const half = (from + h) / 2
      platform(near, h, 0, 1.75)
      platform(away, half, 0.1, 1.75)
      flight([near[1], from], [away[0], half], 0.95, 1.7)
      flight([away[0], half], [near[1], h], 0.12, 0.85)
      rail(wall, near.map((s) => [s, h])[0], [near[1], h], 1.72)
      rail(wall, [away[0], half], [away[1], half], 1.72)
      face(ctx.paint, wall, 1.1, 2.2, h, h + 2.25, DOOR, 0.03)
      face(ctx.metal, wall, 1.3, 2, h + 0.9, h + 2.05, IRON, 0.04)
      from = h
    }
    const [a, b] = [wall.at(near[0], 0, 0.9), wall.at(away[1], 0, 0.9)]
    ctx.colliders.push({ from: [a[0], a[2]], to: [b[0], b[2]], r: 0.85 })
    ctx.field.add(...wall.at(1.6, 6, 2.4), '#ffdcaa', 10, 9)
  }
}

const middle = (ring) => [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length)
