import { rgb } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { wallOf } from '../city/facade.js'
import { rng } from '../random.js'
import { curtain, face, flat, footing, rectangle } from './parts/building.js'
import { lettering } from './parts/lettering.js'
import { RIVER } from './parts/riverGlyphs.js'
import { disc } from './parts/shapes.js'
import { bar } from './parts/span.js'
import { chairStack, deckBoards, slats } from './parts/summerCafe.js'

// Loore, the summer cafe at Raatuse 2 in Ülejõe park, since 2024. The black wooden house stays there all year, but
// from October to April it opens for events only (looresportsbar.ee). So it is closed here: dim rooms, no parasols,
// stacked chairs and snow. The form is from the photos on that page. The lit sign in winter is a guess.
export const ids = [1312418743]
const [ROOF, TOP] = [3, 4.2]
const DEPTH = 4.1

const BLACK = rgb('#26231f')
const BOARD = rgb('#35302b')
const RED = rgb('#b8402a')
const ORANGE = rgb('#d8662c')
const DECK = rgb('#3b3631')
const CHAIR = rgb('#2f3234')
const WARM = [1.7, 0.95, 0.38]
const WHITE = [1.5, 1.45, 1.35]
const NEON = [2, 0.75, 0.2]

/** The front looks at the path from Raatuse street. */
const frontOf = (site) => wallOf(site.ring, 2)

export const keepOut = (site) => {
  const front = frontOf(site)
  return [rectangle(front, 0.5, 2, -1.2, 0)]
}

export function build(ctx, site) {
  const { far, ground } = site
  ctx.colliders.push({ ring: site.ring })
  const random = rng(ids[0])
  const front = frontOf(site)
  const L = front.length
  const { base, low } = footing(site)
  const body = rectangle(front, 0, L, 0, DEPTH)
  body.forEach((_, i) => {
    const wall = wallOf(body, i)
    face(ctx.wood, wall, 0, wall.length, low - 0.3, base + ROOF, BLACK)
    ctx.metal.box(wall, 0, wall.length, base + ROOF - 0.12, base + ROOF + 0.06, 0, 0.07, BLACK)
    if (i % 2) return
    slats(ctx.wood, wall, { y0: base + ROOF, y1: base + TOP, step: 0.2, width: 0.11, depth: 0.05, colour: BOARD, far })
    ctx.wood.box(wall, 0, wall.length, base + TOP - 0.06, base + TOP, -0.08, 0.08, BOARD, { back: true })
    ctx.snow.box(wall, 0, wall.length, base + TOP, base + TOP + 0.05, -0.08, 0.08, SNOW, { back: true })
    // Doors in the middle of both long sides, with a line of light above them.
    curtain(ctx, wall, { s0: L / 2 - 3.2, s1: L / 2 + 3.2, y0: base + 0.1, y1: base + 2.45, floors: 1, spandrel: 0, bay: 1.07, random, lit: 1, levels: [0.08, 0.16], colour: BLACK, far, d: 0.02, shelves: false })
    ctx.glow.box(wall, 0.2, L - 0.2, base + ROOF - 0.2, base + ROOF - 0.15, 0.02, 0.06, WARM)
    for (const s of [2.5, L - 2.5]) ctx.field.add(...wall.at(s, base + 2.3, 1.2), '#ffb45e', 6, 7)
  })
  flat(ctx.snow, body, base + ROOF + 0.08, SNOW)
  stairs(1)
  stairs(3)

  deckBoards(ctx, front, { s0: 0, s1: L, d0: 0, d1: 2.4, ground, colour: DECK })
  for (const s of [0.9, 1.6]) {
    const [x, , z] = front.at(s, 0, 0.5)
    chairStack(ctx, front, { s, d: 0.25, y: ground(x, z) + 0.07, colour: CHAIR, far })
  }
  sign()
  // Bulbs hang between the roof and the trees of the park.
  const back = wallOf(body, 2)
  for (const [s, tree] of [[1, [249.2, -124.5]], [7, [254.7, -114.2]], [14, [262.1, -120.9]]]) {
    const [a, b] = [back.at(s, base + TOP), [tree[0], base + 5, tree[1]]]
    const line = Array.from({ length: 9 }, (_, k) => a.map((v, i) => v + ((b[i] - v) * k) / 8 - (i === 1 ? Math.sin((k / 8) * Math.PI) * 0.7 : 0)))
    ctx.bulbs.line(line, 0.6, [1.5, 0.85, 0.35], 0.07)
  }

  /** Stairs at an end of the house. In plan each step is shorter than the one above, because the outline is slanted. */
  function stairs(index) {
    const slant = wallOf(site.ring, index)
    const [start, way] = index === 1 ? [0, -1] : [L, 1]
    const count = far ? 5 : 15
    const rise = (base + ROOF - low) / count
    const run = DEPTH / count
    for (let k = 0; k < count; k++) {
      const [e0, e1, y] = [k * run, (k + 1) * run, base + ROOF - k * rise]
      const at = (e, p, h) => front.at(start + way * e, h, -p)
      ctx.paint.poly([at(e0, e0, y), at(e1, e1, y), at(e1, DEPTH, y), at(e0, DEPTH, y)], [0, 1, 0], RED)
      ctx.snow.poly([at(e0, e0, y + 0.02), at(e0 + run * 0.45, e0 + run * 0.45, y + 0.02), at(e0 + run * 0.45, DEPTH, y + 0.02), at(e0, DEPTH, y + 0.02)], [0, 1, 0], SNOW)
      ctx.paint.poly([at(e1, e1, y - rise), at(e1, DEPTH, y - rise), at(e1, DEPTH, y), at(e1, e1, y)], [front.r[0] * way, 0, front.r[1] * way], RED)
    }
    // Black boards in steps close both sides, and an orange handrail runs above them.
    const back = wallOf(site.ring, 0)
    const parts = 5
    for (let k = 0; k < parts; k++) {
      const y1 = base + ROOF + 1 - ((base + ROOF - low) * k) / parts
      const [u0, u1] = [k / parts, (k + 1) / parts].map((t) => (index === 1 ? (1 - t) * slant.length : t * slant.length)).sort((a, b) => a - b)
      ctx.wood.box(slant, u0, u1, low - 0.3, y1, -0.09, 0, BLACK, { back: true })
      const [v0, v1] = [k / parts, (k + 1) / parts].map((t) => (index === 1 ? back.length - DEPTH * (1 - t) : DEPTH * (1 - t))).sort((a, b) => a - b)
      ctx.wood.box(back, v0, v1, low - 0.3, y1, -0.09, 0, BLACK, { back: true })
    }
    const [high, foot] = index === 1 ? [slant.length, 0.1] : [0, slant.length - 0.1]
    bar(ctx.paint, slant.at(high, base + ROOF + 1.15, -0.05), slant.at(foot, low + 1.3, -0.05), 0.035, ORANGE)
  }

  function sign() {
    const s = 2.7
    lettering(ctx.glow, front, 'Loore', { s, y: base + ROOF + 0.35, height: 0.62, weight: 0.13, lean: 0.22, d: 0.08, depth: 0.05, colour: WHITE, font: RIVER, sides: !far })
    lettering(ctx.glow, front, 'SPORTS BAR', { s, y: base + ROOF + 0.12, height: 0.15, weight: 0.15, d: 0.08, depth: 0.03, colour: WHITE, font: RIVER, sides: false })
    // Round neon sign: the face of a dog inside a ring of rays.
    const c = { s, y: base + 1.85, d: 0.06, colour: NEON }
    disc(ctx.glow, front, { ...c, r: 0.42, inner: 0.385, parts: far ? 10 : 28 })
    for (const [from, to, x] of [[100, 260, -0.17], [-80, 80, 0.17]]) disc(ctx.glow, front, { ...c, s: s + x, r: 0.13, inner: 0.1, from, to, parts: 14 })
    disc(ctx.glow, front, { ...c, y: c.y - 0.08, r: 0.06, parts: 10 })
    for (const x of [-0.09, 0.09]) disc(ctx.glow, front, { ...c, s: s + x, y: c.y + 0.08, r: 0.03, parts: 6 })
    if (!far) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2
        bar(ctx.glow, front.at(s + Math.cos(a) * 0.48, c.y + Math.sin(a) * 0.48, 0.06), front.at(s + Math.cos(a) * 0.62, c.y + Math.sin(a) * 0.62, 0.06), 0.014, NEON)
      }
    }
    ctx.field.add(...front.at(s, c.y, 1), '#ff9a3c', 7, 6)
    lettering(ctx.paint, front, '2', { s: L - 1.2, y: base + 1.9, height: 0.3, d: 0.01, depth: 0.03, colour: rgb('#d9d6cf'), font: RIVER, sides: false })
  }
}
