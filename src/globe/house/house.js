import { facesSquare } from '../../city/building.js'
import { wallOf } from '../../city/facade.js'
import { sharedWith, streetInFront } from '../../city/street.js'
import { styleOf } from '../../city/styles.js'
import { surfaceValue } from '../../city/wallSurfaces.js'
import { edge, offset, simplify } from '../../geo/polygon.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { rng } from '../../random.js'
import { heightOver, markOf, overlaps, partsOn, startIn, windowsOn } from './read.js'
import { chimney, dormer } from './roof.js'
import { cut, eaveOf, reshape, swell, tallRoof } from './shape.js'
import { PATTERNS, SIGN_KINDS, balcony, bracket, candles, cornerStones, crown, firBox, garland, guildSign, shutters, wallLantern } from './trims.js'

/** Painted wood: shutters and boards, the pattern on them, and the timber below the eaves. */
const PAINTS = [['#2c6f72', '#f0dcb0'], ['#a3303a', '#f4e4c8'], ['#3c6b45', '#f2d68a'], ['#5b4a8c', '#f0d8e0'], ['#b8742c', '#fbeed0'], ['#33588f', '#f4dca0'], ['#8c3a66', '#f6dcc0']].map((pair) => pair.map(rgb))
const TIMBERS = ['#8a5a40', '#6f4a44', '#9a6a44'].map(rgb)
/** Windows lower than this above the base belong to the ground floor, and shops have their own frames. */
const UPPER = 3.4
/** A house with lower eaves is a shed or a kiosk. */
const LOW = 4.2

const clear = (box, parts) => parts.every((p) => !overlaps(box, p))

/** The street walls of a house: { wall, i } in the world, with heights as heights of the world. */
function streetWalls(building, { buildings, roads }) {
  const mapped = simplify(building.ring)
  if (mapped.length < 3) return []
  const ring = offset(mapped, building.step ?? 0)
  const others = buildings.filter((b) => b.id !== building.id)
  return ring.map((_, i) => ({ wall: wallOf(ring, i), i })).filter(({ wall, i }) => wall.length > 3.5 && !sharedWith(ring, i, others) && (facesSquare(ring, i) || streetInFront(edge(ring, i), { roads, buildings: others })))
    .map((w) => ({ ...w, ends: [i => (i + ring.length - 1) % ring.length, i => (i + 1) % ring.length].map((next) => !sharedWith(ring, next(w.i), others)) }))
}

/** Light behind most windows, because a dark house does not look as if somebody lives there. */
export function lightWindows(ctx, windows, random) {
  const { win } = ctx.builders.window
  for (const { first, count } of windows) {
    const light = win[first * 4 + 3]
    if (light > 1.1 || light < 0) continue
    const now = random() < 0.78 ? random.range(0.75, 1.05) : light
    for (let v = first; v < first + count; v++) win[v * 4 + 3] = now
  }
}

/** Shutters, carved boards, fir boxes and candles on the upper windows of one wall. */
function dressWindows(ctx, wall, windows, parts, look, random, near) {
  const { chosen } = look
  const upper = windows.filter((o) => o.y0 > look.base + UPPER && o.s1 - o.s0 > 0.55 && o.s1 - o.s0 < 2.4 && o.y1 - o.y0 > 0.8)
  const gaps = upper.map((o) => {
    const beside = windows.filter((p) => p !== o && p.y0 < o.y1 - 0.2 && p.y1 > o.y0 + 0.2)
    const left = Math.max(-Infinity, ...beside.filter((p) => p.s1 <= o.s0 + 0.05).map((p) => p.s1))
    const right = Math.min(Infinity, ...beside.filter((p) => p.s0 >= o.s1 - 0.05).map((p) => p.s0))
    return Math.min((o.s0 - left) / 2, (right - o.s1) / 2, o.s0 - 0.1, wall.length - o.s1 - 0.1)
  })
  let hasBalcony = !chosen.balcony
  upper.forEach((o, k) => {
    const wide = Math.min((o.s1 - o.s0) * 0.52, 0.62, gaps[k] - 0.08)
    const [y0, y1] = [o.y0 + 0.25, o.y1 - 0.25]
    if (chosen.shutters && wide > 0.27 && clear({ s0: o.s0 - wide, s1: o.s0 - 0.24, y0, y1 }, parts) && clear({ s0: o.s1 + 0.24, s1: o.s1 + wide, y0, y1 }, parts)) shutters(ctx, wall, o, wide, look, near)
    const hood = { s0: o.s0 + 0.1, s1: o.s1 - 0.1, y0: o.y1 + 0.24, y1: o.y1 + 0.75 }
    if (clear(hood, parts) && hood.y1 < look.eave - 0.2) crown(ctx, wall, o, look, near)
    const middle = Math.abs((o.s0 + o.s1) / 2 - wall.length * chosen.at) < 2.2
    if (!hasBalcony && middle && o.y0 < look.base + 7.5 && clear({ s0: o.s0 - 0.5, s1: o.s1 + 0.5, y0: o.y0 - 0.9, y1: o.y0 + 0.6 }, parts.filter((p) => p.d > 0.3))) {
      balcony(ctx, wall, o, look, near)
      hasBalcony = true
    } else if (near && random() < 0.4 && clear({ s0: o.s0, s1: o.s1, y0: o.y0 - 0.4, y1: o.y0 - 0.2 }, parts.filter((p) => p.d > 0.25))) firBox(ctx, wall, o, look, random)
    if (random() < 0.45) candles(ctx, wall, o)
  })
}

/** A rope of fir with lamps below the eaves, and brackets where the house has no cornice. In front of a cornice they looked like loose sticks. */
function dressEaves(ctx, wall, windows, parts, look, random, near) {
  const y = look.eave - 0.1
  const count = Math.max(2, Math.round(wall.length / 2.9))
  const spots = Array.from({ length: count + 1 }, (_, k) => 0.3 + ((wall.length - 0.6) * k) / count)
  const hasCornice = parts.some((p) => p.d > 0.2 && p.s1 - p.s0 > 1.5 && p.y1 > y - 0.9 && p.y0 < y + 0.3)
  if (!hasCornice) for (const s of spots) if (clear({ s0: s - 0.14, s1: s + 0.14, y0: y - 0.7, y1: y }, windows)) bracket(ctx, wall, s, y, 1, look.timber, near)
  if (look.chosen.garland) for (let k = 1; k < spots.length; k++) garland(ctx, wall.at(spots[k - 1], y - 0.18, 1.08), wall.at(spots[k], y - 0.18, 1.08), 0.42, random, near)
}

/** What a chosen house gets, equal near and far. `building` is as in the map. */
function lookOf(building, base, eave) {
  const random = rng(building.id + 24)
  const [colour, pale] = random.pick(PAINTS)
  const style = styleOf(building, rng(building.id), eave - base)
  return {
    base, eave, colour, pale, pattern: random.pick(PATTERNS), timber: random.pick(TIMBERS),
    wallColour: rgb(style.wall), roofColour: rgb(style.roof), roofSurface: surfaceValue(style.roofKind, style.seed),
    chosen: { shutters: random() < 0.85, garland: random() < 0.75, balcony: random() < 0.55, at: random.range(0.3, 0.7), sag: random() < 0.72 ? random.range(0.5, 0.85) : -random.range(0.4, 0.6), belly: random.range(0.18, 0.34), steep: random.range(1.45, 1.8), lanternAt: random.range(1.6, 3) },
  }
}

/** Builds one house of the city and makes a house of a fairy tale from it: the same plan, windows and colours in a soft, crooked form. */
export function addHouse(ctx, { building, base, near, around, ground }, build) {
  const mark = markOf(ctx)
  build()
  const roofStart = startIn(mark, ctx.builders.roof ?? ctx.builders.snow).index
  const roof = ctx.builders.roof
  const eave = roof ? eaveOf(roof, roofStart) : null
  if (eave === null || eave < base + 2.4) return
  const walls = streetWalls(building, around)
  const frames = walls.map(({ wall }) => wall)
  const look = lookOf(building, base, eave)
  const { chosen } = look
  cut(ctx, mark, eave - 0.2, near)
  reshape(ctx, mark, tallRoof(eave, frames, { steep: chosen.steep }))
  if (eave < base + LOW || !walls.length) return

  // Small things use their own random values, because a far house has fewer of them.
  const random = rng(building.id + 7)
  const high = (x, z) => heightOver(roof, roofStart, x, z)
  const seen = walls.map(({ wall }) => ({ windows: windowsOn(ctx, mark, wall), parts: partsOn(ctx, mark, wall) }))
  walls.forEach(({ wall, i, ends }, k) => {
    const { windows, parts } = seen[k]
    lightWindows(ctx, windows, rng(building.id + i))
    if (!windows.length) return
    dressWindows(ctx, wall, windows, parts, look, random, near)
    dressEaves(ctx, wall, windows, parts, look, random, near)
    const step = 9
    for (let s = Math.min(chosen.lanternAt, wall.length / 2), n = 0; s < wall.length - 0.8; s += step, n++) {
      const [x, , z] = wall.at(s, 0, 0.9)
      const y = Math.max(ground(x, z), base) + 3.15
      wallLantern(ctx, wall, s, y, { near, random })
      if (near && n % 2 === 0 && s + 2.6 < wall.length - 0.6) guildSign(ctx, wall, s + 2.6, y + 0.35, SIGN_KINDS[(building.id + i + n) % SIGN_KINDS.length], look)
    }
    if (!building.front) ends.forEach((isFree, end) => {
      const s = end ? wall.length : 0
      const [x, , z] = wall.at(s, 0, 0.2)
      if (isFree) cornerStones(ctx, wall, s, end ? -1 : 1, Math.min(ground(x, z), base), eave - 0.5, random, near)
    })
    if (wall.length < 6) return
    const count = Math.min(4, Math.max(1, Math.round(wall.length / 6.5)))
    for (let n = 0; n < count; n++) {
      const s = ((n + 0.5) / count) * wall.length
      // Some fronts have a gable or dormers of their own there.
      if (!clear({ s0: s - 1.3, s1: s + 1.3, y0: eave + 0.9, y1: eave + 5 }, [...parts, ...windows])) continue
      dormer(ctx, wall, s, { d: 0.2, high, colours: look, wallColour: look.wallColour, roofColour: look.roofColour, roofSurface: look.roofSurface, random, near })
    }
  })
  const main = frames.reduce((a, b) => (b.length > a.length ? b : a))
  for (const t of main.length > 12 ? [0.2, 0.78] : [0.25]) {
    const spot = [-3.4, -2.6, -4.4].map((d) => main.at(main.length * t, 0, d)).find(([x, , z]) => high(x, z) !== null)
    if (spot) chimney(ctx, [spot[0], high(spot[0], spot[2]), spot[2]], Math.atan2(main.n[0], main.n[1]), random, near)
  }
  cut(ctx, mark, base + 3, near)
  reshape(ctx, mark, swell(base, eave, frames, { belly: chosen.belly, sag: chosen.sag * Math.min(1, main.length / 13) }))
}
