import { rgb } from '../../geo/MeshBuilder.js'
import { curtain, face } from '../parts/building.js'
import { FOOT, GROUND } from './plan.js'

export const PALE = rgb('#d9dad5')
export const GREY = rgb('#8b8d91')
const BROWN = rgb('#2e2624')
const STEEL = rgb('#3b3f45')
const FIN = rgb('#8f9294')

/** A band of level blades, as in front of the air ducts of the laboratories. */
export function louvre({ ctx, near }, wall, a, b, y0, y1, colour = FIN) {
  face(ctx.metal, wall, a, b, y0, y1, STEEL, 0.03)
  if (!near) return
  const n = Math.round((y1 - y0) / 0.19)
  for (let i = 0; i < n; i++) {
    const y = y0 + ((i + 0.3) * (y1 - y0)) / n
    ctx.metal.box(wall, a, b, y, y + 0.08, 0.03, 0.12, colour)
  }
}

/** The height of the middle of the louvres in each storey, from the photo. */
const LEVELS = [36.6, 40.4, 44.3, 48.1, 52]

function glazed(c, wall, a, b, y0, y1, floors, options = {}) {
  const { ctx, far, random } = c
  curtain(ctx, wall.raw, { s0: wall.length - b, s1: wall.length - a, y0, y1, bay: 1.35, floors, spandrel: 0, random, lit: 0.3, levels: [0.3, 0.8], run: 5, colour: STEEL, far, behind: 'office', ...options })
}

/** Glass from the ground up to a dark band under the roof or under the high wall. */
export function shopfront(c, wall, a, b, y0, y1, band = 0.9) {
  const { ctx } = c
  if (y0 < GROUND) face(ctx.plaster, wall, a, b, y0, GROUND, GREY)
  const top = y1 - band
  glazed(c, wall, a, b, Math.max(y0, GROUND), top, 1, { lit: 0.6 })
  if (band) face(ctx.metal, wall, a, b, top, y1, BROWN)
}

function slab(c, block, { side, wall, a, b, y0, y1 }) {
  const { ctx } = c
  const L = wall.length
  if (side === 'back') {
    // The laboratories look to the north-west through glass. Blades hide the machines above them.
    glazed(c, wall, a, b, y0, 51, 4, { lit: 0.35 })
    face(ctx.paint, wall, a, b, 54.6, y1, PALE)
    louvre(c, wall, a, b, 51, 54.6)
    return
  }
  face(ctx.paint, wall, a, b, y0, y1, PALE)
  if (side === 'right') {
    // One narrow window from the ground storey nearly to the roof.
    const [s, w] = [L * 0.7, 0.75]
    ctx.metal.box(wall, s - w, s + w, y0, 51, 0, 0.05, STEEL)
    glazed(c, wall, s - w + 0.08, s + w - 0.08, y0 + 0.05, 50.9, 5, { bay: 0.67, lit: 0.15, d: 0.06 })
  }
  if (side === 'front') {
    // The core of the stairs or the link to the other house stands in front of a part of this wall.
    const [end, next] = block.v[0] ? [40.8, 52.6] : [45.8, 51.4]
    const inside = (from, to, draw) => {
      const [p, q] = [Math.max(a, from), Math.min(b, to)]
      if (q > p) draw(p, q)
    }
    for (const y of LEVELS) {
      for (const [from, to] of [[1.2, end - 0.1], [54.2, 56.4]]) if (y - 0.55 > y0) inside(from, to, (p, q) => louvre(c, wall, p, q, y - 0.55, y + 0.55))
    }
    inside(next + 0.1, next + 1.3, (p, q) => glazed(c, wall, p, q, 35.2, 51, 5, { bay: 1.2, lit: 0.1, d: 0.05 }))
  }
}

/** The walls of one visible part of a block. */
export function dress(c, block, part) {
  const { ctx } = c
  const { side, wall, a, b, y0, y1 } = part
  if (block.name === 'slab') return slab(c, block, part)
  if (block.name === 'link' && side === 'right') {
    glazed(c, wall, a, b, y0, 51, 4, { lit: 0.35 })
    louvre(c, wall, a, b, 51, 54.6)
    return face(ctx.plaster, wall, a, b, 54.6, y1, GREY)
  }
  if (block.name === 'ground' && side === 'left') return face(ctx.paint, wall, a, b, y0, y1, PALE)
  if (['ground', 'street'].includes(block.name) && side !== 'left') return y1 - y0 > 2.5 ? shopfront(c, wall, a, b, y0, y1, block.name === 'ground' ? 0.55 : 0.95) : face(ctx.metal, wall, a, b, y0, y1, BROWN)
  if (block.name === 'plant') {
    if (side === 'right') return shopfront(c, wall, a, b, y0, y1)
    face(ctx.paint, wall, a, b, y0, y1, PALE)
    if (side === 'front') louvre(c, wall, 5.6, 12.8, GROUND + 0.35, GROUND + 3.1, PALE)
    return
  }
  if (block.name === 'hall') {
    if (side === 'right') return
    face(ctx.plaster, wall, a, b, y0, y1, GREY)
    if (side === 'front' && a < 1) {
      ctx.metal.box(wall, 0.3, 14.4, GROUND + 0.15, 38, 0, 0.05, STEEL)
      glazed(c, wall, 0.4, 14.3, GROUND + 0.2, 37.95, 3, { bay: 1.5, lit: 0.4, d: 0.06 })
    }
    return
  }
  if (block.name === 'north' && side === 'right') {
    face(ctx.plaster, wall, a, b, FOOT, GROUND, GREY)
    ctx.plaster.box(wall, a, b, 34.4, y1, -0.4, 0, GREY)
    for (const s of [a, b - 0.5]) ctx.plaster.box(wall, s, s + 0.5, GROUND, 34.4, -0.4, 0, GREY, { bottom: false })
    return glazed(c, wall, a + 0.5, b - 0.5, GROUND, 34.4, 2, { d: -0.4, lit: 0.6 })
  }
  face(block.name === 'plain' ? ctx.paint : ctx.plaster, wall, a, b, y0, y1, block.name === 'plain' ? PALE : GREY)
}
