import { rgb } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { SURFACE, surfaceValue } from '../city/wallSurfaces.js'
import { wallOf } from '../city/facade.js'
import { rng } from '../random.js'
import { wallAcross } from '../rooms/front.js'
import { roomsOf } from '../rooms/list.js'
import { openFront } from './kvartal/entrances.js'
import { ROUNDED } from './parts/glyphs.js'
import { lettering } from './parts/lettering.js'
import { curtain, EVENING, face, flat, flatRoof, footing } from './parts/building.js'

// Glass building between Hotel Dorpat and the Plasku tower. It has a low brick part with a terrace to the
// river, and a taller part behind it. The river side follows an evening photo. The other sides are a guess.
const [LOW, TALL] = [1526348504, 30237695]
export const ids = [LOW, TALL]
/** Walls of the taller part: the one with the doors from the bus station to the mall Tasku, and those to the other houses of the mall. */
const [STATION, BETWEEN] = [8, [9, 10, 11, 13, 14]]
/** Walls of the taller part: the one that the gallery to the hotel starts from. */
const GALLERY = 2
/** Walls of the low part: those to the taller part, and the small round one at Plasku. The doors of the mall make it straight. */
const [LOW_BETWEEN, PLASKU] = [[3, 4], { from: 6, to: 10 }]
const [TERRACE, LOBBY, ROOF] = [5, 9.5, 19]
/** Lit glass lobby on the corner of the low part. The brick walls start next to it. */
const CORNER = [[539.6, 141.6], [543.5, 151], [545.8, 156.3], [531, 166.2], [527, 158]]
const LOBBY_EDGES = [1, 2]
/** The outside stairs, along the river front from the foot to the terrace. */
const STAIRS = { foot: 54, top: 43.5, d0: 0.05, d1: 1.9 }

const BRICK = rgb('#7c5140')
const STEEL = rgb('#6d7a84')
const PALE = rgb('#b9bfc0')
const DARK = rgb('#262d33')
const LAMP = [2.2, 2.1, 1.7]
const RED = [1.5, 0.06, 0.05]
const SIGN = [0.38, 1.05, 1.15]

export function build(ctx, site) {
  // Tasku has the obstacle of all houses of the mall for the player.
  ctx.colliders.push({ ring: site.ring, hollow: [] })
  const random = rng(site.id)
  const { base, low } = footing(site)
  if (site.id === TALL) tall(ctx, site, base, low, random)
  else terrace(ctx, site, base, low, random)
}

function tall(ctx, { ring, far, ground }, base, low, random) {
  ring.forEach((_, i) => {
    const wall = wallOf(ring, i)
    const L = wall.length
    const glass = (s0, s1, options) => curtain(ctx, wall, { s0, s1, bay: 1.8, random, colour: STEEL, far, ...options })
    const street = (s0, s1, y0) => {
      if (y0 < base) face(ctx.plaster, wall, s0, s1, y0, base + 0.2, STEEL)
      glass(s0, s1, { y0: Math.max(y0, base + 0.2), y1: base + TERRACE, floors: 1, spandrel: 0.1, lit: 0.75, levels: [0.5, 0.9], run: 5 })
    }
    if (i === STATION) {
      openFront(ctx, wall, [0, L, low - 0.4, base + TERRACE], street, { rooms: roomsOf(TALL), ring, ground, far, colour: STEEL })
      ctx.metal.box(wall, 0, L, base + 2.75, base + 2.95, 0, 1.6, DARK)
      ctx.field.add(...wall.at(L / 2, base + 2.4, 2), '#ffe6c4', 10, 9)
      if (!far) lettering(ctx.glow, wall, 'TASKU', { s: L / 2, y: base + 3.1, height: 0.55, width: 2.3, weight: 0.17, font: ROUNDED, d: 1.5, depth: 0.08, colour: SIGN, sides: true })
    } else if (BETWEEN.includes(i)) wallAcross(ctx, wall, roomsOf(TALL), (s0, s1) => face(ctx.plaster, wall, s0, s1, low - 0.4, base + TERRACE, STEEL))
    else street(0, L, low - 0.4)
    // Over the lobby the glass is pale and shows the sky. Further on it is dark.
    const river = i === ring.length - 2
    const split = river ? Math.max(0, L - 26) : L
    if (i === GALLERY) openFront(ctx, wall, [0, L, base + TERRACE, base + ROOF - 0.5], (s0, s1, y0, y1) => glass(s0, s1, { y0, y1, floors: Math.max(1, Math.round((y1 - y0) / 3.4)), spandrel: 0.25, lit: 0.25, levels: [0.3, 0.8], run: 3 }), { rooms: roomsOf(TALL), ring, ground, far, colour: STEEL, isUpper: true })
    else if (split > 0) glass(0, split, { y0: base + TERRACE, y1: base + ROOF - 0.5, floors: 4, spandrel: 0.25, lit: 0.25, levels: [0.3, 0.8], run: 3 })
    if (river) {
      glass(split, L, { y0: base + TERRACE, y1: base + LOBBY + 1, floors: 1, spandrel: 0, lit: 1, levels: [0.6, 0.8], run: 5 })
      glass(split, L, { y0: base + LOBBY + 1, y1: base + ROOF - 0.5, floors: 3, spandrel: 0.8, sky: EVENING, lit: 0.2, levels: [0.3, 0.5], run: 3 })
    }
  })
  flatRoof(ctx, ring, base + ROOF - 0.5, STEEL, { rim: 0.5, over: 0.2 })
}

function terrace(ctx, { ring, far, ground }, base, low, random) {
  const rooms = roomsOf(LOW)
  const top = base + TERRACE
  ctx.plaster.surface = surfaceValue(SURFACE.brick, 0.4)
  ring.forEach((_, i) => {
    if (LOBBY_EDGES.includes(i) || (i >= PLASKU.from && i < PLASKU.to)) return
    const wall = wallOf(ring, i)
    const brick = (s0, s1) => face(ctx.plaster, wall, s0, s1, low - 0.4, top, BRICK)
    if (LOW_BETWEEN.includes(i)) wallAcross(ctx, wall, rooms, brick)
    else brick(0, wall.length)
  })
  ctx.plaster.surface = 0
  plasku()
  flat(ctx.snow, ring, top - 0.05, SNOW)
  const front = wallOf(ring, 0)
  shops()
  stairs()
  for (const s of [9, 30, 44, 53]) ctx.field.add(...front.at(s, base + 3.4, 3.4), '#ffc98a', 12, 13)
  rail(front, 0, STAIRS.top, top)
  lobby()

  /** The doors to the mall below the Plasku tower. */
  function plasku() {
    const outline = [...ring.slice(0, PLASKU.from + 1), ...ring.slice(PLASKU.to)]
    const wall = wallOf(outline, PLASKU.from)
    const L = wall.length
    openFront(ctx, wall, [0, L, low - 0.4, top], (s0, s1, y0, y1) => face(ctx.plaster, wall, s0, s1, y0, y1, STEEL), { rooms, ring: outline, ground, far, colour: STEEL })
    ctx.metal.box(wall, 0, L, base + 2.75, base + 2.95, 0, 1.6, DARK)
    ctx.field.add(...wall.at(L / 2, base + 2.4, 2), '#ffe6c4', 10, 9)
    if (!far) lettering(ctx.glow, wall, 'TASKU', { s: L / 2, y: base + 3.1, height: 0.55, width: 2.3, weight: 0.17, font: ROUNDED, d: 1.5, depth: 0.08, colour: SIGN, sides: true })
  }

  /** Shop fronts below the terrace, in red light. */
  function shops() {
    for (const [s0, s1] of [[3, 12], [14, 21], [24, 39]]) {
      curtain(ctx, front, { s0, s1, y0: base + 0.3, y1: base + 3, floors: 1, spandrel: 0, bay: 1.8, random, lit: 1, levels: [0.7, 1], run: 4, colour: DARK, far, d: 0.03 })
      ctx.metal.box(front, s0 - 0.2, s1 + 0.2, base + 3, base + 3.9, 0, 0.5, DARK)
      ctx.glow.box(front, s0, s1, base + 3.15, base + 3.3, 0.5, 0.56, RED)
      ctx.field.add(...front.at((s0 + s1) / 2, base + 2.6, 2), '#ff3a2a', 13, 11)
    }
  }

  function stairs() {
    const { foot, top: end, d0, d1 } = STAIRS
    const count = far ? 6 : 28
    const [run, rise] = [(foot - end) / count, (top - low) / count]
    for (let k = 0; k < count; k++) {
      const s = foot - k * run
      ctx.plaster.box(front, s - run, s, low - 0.3, low + (k + 1) * rise, d0, d1, PALE)
      ctx.snow.box(front, s - run, s - run * 0.6, low + (k + 1) * rise, low + (k + 1) * rise + 0.02, d0, d1, SNOW)
    }
    const n = [front.n[0], 0, front.n[1]]
    for (const h of [0.5, 1]) for (const sign of [1, -1]) ctx.metal.poly([[foot, low + h], [end, top + h], [end, top + h + 0.08], [foot, low + h + 0.08]].map(([s, y]) => front.at(s, y, d1 - 0.04 + sign * 0.02)), n.map((v) => v * sign), PALE)
    for (let k = 0; k <= 7; k++) {
      const s = foot + ((end - foot) * k) / 7
      const y = low + ((top - low) * k) / 7
      ctx.metal.box(front, s - 0.03, s + 0.03, y, y + 1.05, d1 - 0.08, d1 - 0.02, PALE, { back: true })
    }
    const corners = [[foot, 0], [end, 0], [end, d1], [foot, d1]].map(([s, d]) => front.at(s, 0, d))
    ctx.colliders.push({ ring: corners.map(([x, , z]) => [x, z]) })
  }

  function rail(wall, s0, s1, y) {
    for (const h of [0.5, 1]) ctx.metal.box(wall, s0, s1, y + h, y + h + 0.05, -0.2, -0.15, PALE, { back: true })
    if (!far) for (let s = s0; s <= s1; s += 1.6) ctx.metal.box(wall, s - 0.025, s + 0.025, y, y + 1, -0.2, -0.15, PALE, { back: true })
  }

  /** The glass corner with the doors of the mall to the hotel. */
  function lobby() {
    const corner = [ring[1], ring[2], ...CORNER.slice(2)]
    const y1 = base + LOBBY - 0.5
    const middle = (base + 0.2 + y1) / 2
    corner.forEach((_, i) => {
      const wall = wallOf(corner, i)
      const L = wall.length
      const glass = (from, to, s0 = 0, s1 = L) => curtain(ctx, wall, { s0, s1, y0: from, y1: to, floors: 1, spandrel: 0.06, bay: 1.7, random, lit: 1, levels: [0.75, 1], run: 6, shelves: false, colour: STEEL, far })
      const lower = (s0, s1, y0) => {
        if (y0 < base) face(ctx.plaster, wall, s0, s1, y0, base + 0.2, STEEL)
        glass(Math.max(y0, base + 0.2), middle, s0, s1)
      }
      // The hall of the mall goes through the walls that are not at the street.
      if (i < 2) openFront(ctx, wall, [0, L, low - 0.4, middle], lower, { rooms, ring, ground, far, colour: STEEL })
      // The wall to the taller part stands behind the third side.
      else if (i > 2) lower(0, L, low - 0.4)
      if (i === 2) return face(ctx.plaster, wall, 0, L, middle, y1, STEEL)
      glass(middle, y1)
      // Lamps shine down from the roof edge.
      for (let s = 1; s < L; s += 2.4) ctx.glow.poly([[s - 0.15, 0.5], [s + 0.15, 0.5], [s + 0.15, 0.8], [s - 0.15, 0.8]].map(([u, d]) => wall.at(u, y1 - 0.17, d)), [0, -1, 0], LAMP)
      if (i < 2) ctx.field.add(...wall.at(L / 2, base + 5, 2.6), '#fff0cf', 26, 14)
    })
    // The low roof is above the doors.
    const front = wallOf(corner, 0)
    ctx.metal.box(front, 6.4, front.length, base + 2.7, base + 3, 0, 1.4, DARK)
    if (!far) lettering(ctx.glow, front, 'TASKU', { s: front.length - 1.8, y: base + 3.1, height: 0.55, width: 2.3, weight: 0.17, font: ROUNDED, d: 1.3, depth: 0.08, colour: SIGN, sides: true })
    flatRoof(ctx, corner, y1, PALE, { rim: 0.5, over: 1 })
  }
}
