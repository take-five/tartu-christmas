import { rgb } from '../geo/MeshBuilder.js'
import { wallOf } from '../city/facade.js'
import { rng } from '../random.js'
import { curtain, face, flatRoof, footing, frontFrame, punched, rectangle } from './parts/building.js'
import { SERIF } from './parts/glyphs.js'
import { lettering } from './parts/lettering.js'

// Hotel by the river: a dark panel front, a rounded corner with bands of
// windows, a long glass side and a restaurant on the ground floor.
export const ids = [30234913]
const [ROOF, UPPER, GROUND, FLOORS] = [20.4, 22.3, 3.9, 6]
/** The bridge to Tasku. The height data has only the ground below it, and it is on the second floor. The height is a guess. */
const [TO_TASKU, UP] = [234992423, 4.6]
export const decks = (list) => list.map((d) => (d.id === TO_TASKU ? { ...d, heights: d.heights.map((y) => y + UP) } : d))
const PANEL = rgb('#66798a')
const BRICK = rgb('#6b4436')
const RED = [1.5, 0.05, 0.04]
const STEEL = rgb('#59626a')

export function build(ctx, site) {
  ctx.colliders.push({ ring: site.ring })
  const { far } = site
  const random = rng(ids[0])
  const { base, low } = footing(site)
  const { ring } = site
  const walls = ring.map((_, i) => wallOf(ring, i))
  const main = walls.reduce((best, w) => (w.n[0] < -0.5 && w.n[1] < -0.5 && w.length > 25 ? w : best), walls[0])
  const [y0, y1] = [base + GROUND, base + ROOF - 0.4]

  for (const wall of walls) {
    const L = wall.length
    face(ctx.plaster, wall, 0, L, low - 0.4, base + 0.3, STEEL)
    const riverside = wall.n[0] > 0.6 && wall.n[1] < -0.5
    if (wall === main) {
      face(ctx.plaster, wall, 0, 4.2, base + 0.3, base + ROOF - 0.4, BRICK)
      curtain(ctx, wall, { s0: 1.6, s1: 3, y0, y1, floors: FLOORS, spandrel: 0.4, random, lit: 0.3, levels: [0.3, 0.7], colour: STEEL, far, d: 0.02 })
      punched(ctx, wall, { s0: 4.2, s1: L, y0, y1, floors: FLOORS, bay: 2.85, width: 1.5, height: 1.65, sill: 0.62, random, lit: 0.42, levels: [0.3, 0.85], colour: PANEL, frame: STEEL, far })
      restaurant(ctx, wall, 4.2, L, base, random, far)
    } else if (riverside) {
      restaurant(ctx, wall, 0, L, base, random, far)
      curtain(ctx, wall, { y0, y1, floors: FLOORS, spandrel: 0.34, bay: 1.7, random, lit: 0.36, levels: [0.3, 0.8], run: 2, drapes: true, colour: STEEL, far })
      // Metal fins below the roof.
      if (!far) for (let s = 1; s < L; s += 1.7) ctx.metal.box(wall, s - 0.05, s + 0.05, base + ROOF - 0.5, base + ROOF - 0.35, 0, 0.9, STEEL)
    } else if (L < 3) {
      // The corner is round and has one window band per floor.
      restaurant(ctx, wall, 0, L, base, random, far)
      curtain(ctx, wall, { y0, y1, floors: FLOORS, spandrel: 0.4, bay: 3, random, lit: 0.4, levels: [0.3, 0.8], colour: PANEL, far })
    } else {
      punched(ctx, wall, { y0: base + 0.3, y1, floors: FLOORS + 1, bay: 3.2, width: 1.3, height: 1.6, sill: 0.7, random, lit: 0.35, levels: [0.3, 0.8], colour: BRICK, frame: STEEL, far })
    }
  }
  flatRoof(ctx, ring, base + ROOF - 0.4, STEEL, { rim: 0.4, over: 0.3 })
  // The top floor stands back from the edges.
  const upper = rectangle(frontFrame(ring, walls.indexOf(main)), 13.5, 27, 6, 67)
  upper.forEach((_, i) => face(ctx.plaster, wallOf(upper, i), 0, wallOf(upper, i).length, base + ROOF - 0.4, base + UPPER - 0.3, STEEL))
  flatRoof(ctx, upper, base + UPPER - 0.3, STEEL, { rim: 0.3 })

  // Cool light from the river front shows the blue-grey panels.
  for (const t of [0.3, 0.75]) ctx.field.add(...main.at(main.length * t, base + 12, 8), '#a9c4ec', 26, 17)
  name(ctx, main, base + ROOF, far)
}

/** Red letters on the roof edge, with a flame between the two words. */
function name(ctx, wall, roof, far) {
  const [y, height] = [roof + 0.75, 1.35]
  const options = { y, height, weight: 0.15, d: 0.1, depth: 0.14, colour: RED, font: SERIF, sides: !far, back: true }
  const middle = 15.2
  lettering(ctx.glow, wall, 'HOTELL', { ...options, s: middle + 6, width: 9 })
  lettering(ctx.glow, wall, 'DORPAT', { ...options, s: middle - 6, width: 9 })
  // The flame has five leaves that start at one point.
  for (const lean of [-1, -0.5, 0, 0.5, 1]) {
    const [u, v] = [Math.sin(lean) * 1.15, Math.cos(lean) * (1.9 - Math.abs(lean) * 0.4)]
    const [a, b] = [-v * 0.13, u * 0.13]
    const leaf = [[0, 0], [u * 0.55 + a, v * 0.55 + b], [u, v], [u * 0.55 - a, v * 0.55 - b]]
    for (const [d, sign] of [[0.24, 1], [0.1, -1]]) ctx.glow.poly(leaf.map(([s, h]) => wall.at(middle + s, y - 0.15 + h, d)), [wall.n[0] * sign, 0, wall.n[1] * sign], RED)
  }
  for (let s = middle - 10; s <= middle + 10.1; s += 4) ctx.metal.box(wall, s - 0.04, s + 0.04, roof - 0.1, y + 0.1, 0.1, 0.18, STEEL, { back: true })
}

/** Ground floor glass with an icicle garland above it. */
function restaurant(ctx, wall, s0, s1, base, random, far) {
  curtain(ctx, wall, { s0, s1, y0: base + 0.3, y1: base + GROUND - 0.3, floors: 1, spandrel: 0, bay: 2.4, random, lit: 1, levels: [0.7, 1], run: 6, colour: STEEL, far })
  ctx.plaster.box(wall, s0, s1, base + GROUND - 0.35, base + GROUND, 0, 0.3, PANEL)
  if (s1 - s0 < 3) return
  const count = Math.floor((s1 - s0) / 0.3)
  for (let k = 0; k < count; k++) {
    const s = s0 + (k + 0.5) * 0.3
    const drop = 0.25 + 0.55 * random()
    ctx.bulbs.line([wall.at(s, base + GROUND - 0.36, 0.34), wall.at(s, base + GROUND - 0.36 - drop, 0.34)], 0.16, [3.4, 2, 0.8], 0.03, 0.15)
  }
  for (let s = s0 + 3; s < s1; s += 6) ctx.field.add(...wall.at(s, base + GROUND - 1, 1.8), '#ffb765', 9, 10)
}
