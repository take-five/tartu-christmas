import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { offset } from '../geo/polygon.js'
import { rng } from '../random.js'
import { door, footing, lid, ngon, side, skirt } from './classic.js'
import { band, glazing, infill, pierced, reveal, shifted, snowOn } from './gothic.js'

const PINK = rgb('#cf8a7f')
const JOINT = rgb('#9c5d54')
const LACE = rgb('#eceae4')
const BROWN = rgb('#5a3227')
const TILE = rgb('#8a4a38')
const SNOW = rgb('#c9d2e0')
const EAVES = 3.35

export const ids = [30228556]

/** Eight-sided wooden cafe with white carved boards. It is open in winter. */
export function build(ctx, site) {
  const near = !site.far
  const random = rng(site.id)
  const { base, low } = footing(site)
  const centre = [-348, 8.1]
  const ring = ngon(centre, 4.05, 8)
  const m = (y) => new THREE.Matrix4().makeTranslation(centre[0], base + y, centre[1])
  // The door is on the side that looks to the north-east.
  const facing = (w) => w.n[0] * 0.9 - w.n[1] * 0.4
  const walls = ring.map((_, i) => side(ring, i, base))
  const front = walls.reduce((best, w) => (facing(w) > facing(best) ? w : best))

  for (const wall of walls) {
    const l = wall.length
    const isFront = wall === front
    const pairs = isFront ? [[0.72, 1.05, 1.75, 0.95], [2.18, 1.3, 0.12, 2.5]] : [[l * 0.27, 1.3, 0.95, 1.65], [l * 0.73, 1.3, 0.95, 1.65]]
    const openings = pairs.map(([s, w, y, h], k) => ({ s, w, y, h, bars: [3, 3], ...(isFront && k ? { door: BROWN } : {}) }))
    pierced(ctx.plaster, wall, [0, l], [low - base, EAVES], near ? openings : [], PINK)
    if (near) boards(ctx, wall, openings)
    for (const o of openings) {
      const back = shifted(wall, near ? -0.1 : 0.02)
      const [light, seed] = [0.7 + random() * 0.25, random()]
      if (near) reveal(ctx.wood, wall, o, 0.1, BROWN)
      if (o.door) {
        if (near) door(ctx, back, { ...o, h: 0.8 })
        glazing(ctx, back, { ...o, y: o.y + 0.8, h: o.h - 0.8 }, light, seed, { bars: [1, 2], colour: BROWN, frame: near, bar: 0.09 })
      } else glazing(ctx, back, o, light, seed, { bars: o.bars, colour: BROWN, frame: near, bar: 0.05 })
      lace(ctx, wall, o, near)
    }
    skirting(ctx, wall, isFront ? [0, 1.45] : [0, l], near)
    for (const s of [0, l]) ctx.paint.box(wall, s - 0.07, s + 0.07, 0, EAVES, 0, 0.05, LACE)
    if (isFront) {
      ctx.plaster.box(wall, 1.3, 3, low - base, 0.12, 0, 0.9, rgb('#8b8781'))
      snowOn(ctx, wall, 1.3, 3, 0.12, 0.05, 0.9, 0.04)
    }
    ctx.field.add(...wall.at(l / 2, 1.7, 0.9), '#ffb45e', isFront ? 9 : 5.5, 6.5)
  }

  const eaves = offset(ring, 0.75)
  const cap = ngon(centre, 0.35, 8)
  skirt(ctx.wood, ring, base + EAVES - 0.05, eaves, base + EAVES - 0.02, BROWN)
  lid(ctx.wood, eaves, base + EAVES - 0.02, PINK, -1)
  skirt(ctx.roof, eaves, base + EAVES + 0.12, cap, base + 4.6, TILE)
  skirt(ctx.paint, eaves, base + EAVES - 0.12, eaves, base + EAVES + 0.12, LACE)
  if (near) for (let i = 0; i < 8; i++) {
    const w = side(eaves, i, base)
    const n = 26
    for (let k = 0; k < n; k++) {
      const [a, b] = [(w.length * k) / n, (w.length * (k + 1)) / n]
      ctx.paint.poly([w.at(a, EAVES - 0.12, 0.01), w.at(b, EAVES - 0.12, 0.01), w.at((a + b) / 2, EAVES - 0.24, 0.01)], [w.n[0], 0, w.n[1]], LACE)
    }
  }
  ctx.wood.add(new THREE.CylinderGeometry(0.26, 0.32, 0.4, 8), m(4.7), BROWN)
  ctx.snow.add(new THREE.ConeGeometry(0.45, 0.25, 8), m(5), SNOW)
  ctx.colliders.push({ ring })
}

/** Thin dark joints between the wall boards. */
function boards(ctx, wall, openings) {
  for (let y = 0.8; y < EAVES; y += 0.14) {
    let from = 0
    for (const o of [...openings.filter((o) => o.y < y && o.y + o.h > y), { s: wall.length, w: 0 }]) {
      const to = o.s - o.w / 2
      if (to - from > 0.05) ctx.plaster.poly([wall.at(from, y, 0.006), wall.at(to, y, 0.006), wall.at(to, y + 0.016, 0.006), wall.at(from, y + 0.016, 0.006)], [wall.n[0], 0, wall.n[1]], JOINT)
      from = o.s + o.w / 2
    }
  }
}

/** Two carved half-round boards above a window. */
function lace(ctx, wall, o, near) {
  const w = o.w / 2
  for (const d of [-w / 2, w / 2]) {
    const arch = { s: o.s + d, w: w + 0.02, y: o.y + o.h + 0.05, h: 0.01, rise: w / 2, arc: near ? 12 : 6 }
    const at = shifted(wall, 0.04)
    if (!near) {
      infill(ctx.paint, at, arch, LACE)
      continue
    }
    band(ctx.paint, at, arch, { ...arch, w: arch.w - 0.14, rise: arch.rise - 0.07 }, LACE)
    // Scrolls and a leaf inside the arch, simplified to rings.
    const disc = (s, y, r) => ctx.paint.poly(Array.from({ length: 9 }, (_, k) => at.at(s + Math.cos((k / 9) * 6.283) * r, y + Math.sin((k / 9) * 6.283) * r)), [wall.n[0], 0, wall.n[1]], LACE)
    for (const [ds, dy, r] of [[-0.18, 0.07, 0.06], [0.18, 0.07, 0.06], [0, 0.09, 0.05], [-0.1, 0.16, 0.045], [0.1, 0.16, 0.045], [0, 0.22, 0.05]]) disc(arch.s + ds, arch.y + dy, r)
  }
  if (!near) return
  const [l, r, b, t] = [o.s - o.w / 2, o.s + o.w / 2, o.y, o.y + o.h]
  for (const box of [[l - 0.07, l, b, t], [r, r + 0.07, b, t], [l - 0.07, r + 0.07, t, t + 0.06], [l - 0.07, r + 0.07, b - 0.07, b]]) ctx.paint.box(wall, ...box, 0, 0.05, LACE)
}

/** White board with cut-outs along the foot of the wall. */
function skirting(ctx, wall, [a, b], near) {
  const at = shifted(wall, 0.05)
  const out = [wall.n[0], 0, wall.n[1]]
  ctx.paint.box(wall, a, b, 0.08, 0.72, 0, 0.04, LACE)
  if (!near) return
  const n = Math.round((b - a) / 0.17)
  for (let k = 0; k < n; k++) {
    const s = a + ((b - a) * (k + 0.5)) / n
    for (const [y, h, w] of [[0.5, 0.11, 0.035], [0.22, 0.09, 0.05]]) ctx.plaster.poly([at.at(s, y - h, 0), at.at(s + w, y, 0), at.at(s, y + h, 0), at.at(s - w, y, 0)], out, PINK)
  }
}
