import * as THREE from 'three'
import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { courtWalls, measuredRoof, wallTop, withCorners } from '../geo/measuredRoof.js'
import { edge, inside, offset, simplify } from '../geo/polygon.js'
import { COARSE_GRID, FINE_GRID, gableUnder, roofFaces, roofHeight } from '../geo/roof.js'
import { holesOf, splitAt, topsBetween } from '../passages/cut.js'
import { addPassage, measuredPassages } from '../passages/passages.js'
import { rng } from '../random.js'
import { locate, heading } from '../square/layout.js'
import { gable, moulding, opening, wallOf, windowTrim } from './facade.js'
import { cellarWindow, cornerBoards, dentils, downpipe, quoins } from './facade/details.js'
import { panelDoor } from './facade/doors.js'
import { DARK_PLATE, WHITE_PLATE, numberPlate, streetSign } from './facade/labels.js'
import { SHOP_COLOURS, hangingSign, shopfront } from './facade/shopfront.js'
import { shopSeed, wordOf } from './facade/shopKinds.js'
import { kindAt, shopsIn } from './facade/shopsIn.js'
import { sash, shutters, surround } from './facade/windows.js'
import { LIT, addDescribedWall } from './fronts/describedWall.js'
import { FROM_CORNER, freePlace } from './signs/freePlace.js'
import { sharedWith, streetInFront } from './street.js'
import { styleOf } from './styles.js'
import { SURFACE, surfaceValue } from './wallSurfaces.js'

export const SNOW = rgb('#c9d2e0')
const PIPES = ['#8a857a', '#6f757a', '#5a3a30'].map(rgb)
// The wood texture is dark, and doors are painted.
const DOOR_LIGHT = 1.9
const AWNINGS = ['#5f1f22', '#24402f', '#7c6a4a', '#2b3648'].map(rgb)
/** A larger step in the height of a wall starts a new part. */
const STEP = 2.5
/** Far enough from the wall behind that the glass of a window is in front of it. */
const COURT = 0.22
/** The plinth stands out from the wall by this much. */
const PLINTH = 0.09
const SQUARE = { shops: true, light: 7.5 }

/** True for a wall that looks onto the square. */
export function facesSquare(ring, i) {
  const e = edge(ring, i)
  const [u, v] = locate((e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2)
  const [u2, v2] = locate((e.a[0] + e.b[0]) / 2 + e.normal[0], (e.a[1] + e.b[1]) / 2 + e.normal[1])
  return u > -52 && u < 145 && Math.abs(v) < 28 && Math.abs(v2) - Math.abs(v) < -0.75 && Math.abs(u2 - u) < 0.6
}

/**
 * The mean height of the street along the walls that look onto the square, or null for another house.
 * The square slopes along the houses, and their doors open onto it.
 */
export function frontBase(ring, ground) {
  const fronts = ring.map((_, i) => i).filter((i) => facesSquare(ring, i)).map((i) => wallOf(ring, i))
  if (!fronts.length) return null
  const [sum, length] = fronts.reduce(([sum, length], wall) => {
    const heights = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const [x, , z] = wall.at(wall.length * t, 0, 0.4)
      return ground(x, z)
    })
    return [sum + (heights.reduce((a, b) => a + b) / heights.length) * wall.length, length + wall.length]
  }, [0, 0])
  return sum / length
}

/** Heights of the storeys of one wall. A lower part of a building has fewer storeys. */
function storeys(style, eave) {
  if (eave === style.eave) return { levels: style.levels, groundTop: style.groundTop, upper: style.upper }
  const groundTop = Math.min(style.groundTop, eave)
  const above = eave - groundTop - 0.5
  const count = Math.max(0, Math.round(above / (style.upper || 3.3)))
  return { levels: 1 + count, groundTop: count ? groundTop : eave, upper: count ? above / count : 0 }
}

/**
 * Parts of a wall with a similar height. A gateway or a low annex in the same outline must not
 * take the windows from the rest of the wall.
 */
export function spansOf(wall, tops) {
  const spans = []
  for (const { s0, s1, y0, y1 } of tops) {
    const low = Math.min(y0, y1)
    const last = spans.at(-1)
    if (last && Math.abs(last.eave - low) < STEP) {
      last.s1 = s1
      last.eave = Math.min(last.eave, low)
    } else spans.push({ s0, s1, eave: low })
  }
  return spans.map(({ s0, s1, eave }) => ({
    eave, from: s0,
    part: { ...wall, length: s1 - s0, at: (s, y, d) => wall.at(s0 + s, y, d) },
    tops: tops.filter((t) => t.s0 >= s0 - 0.01 && t.s1 <= s1 + 0.01).map((t) => ({ ...t, s0: t.s0 - s0, s1: t.s1 - s0 })),
  }))
}

/** Splits the parts of a wall { part, eave, from, tops } at the openings of passages. */
const cutParts = (parts, holes) => (holes.length ? parts.flatMap(({ part, eave, from = 0, tops }) =>
  splitAt(part.length, holes.map((h) => ({ ...h, s0: h.s0 - from, s1: h.s1 - from }))).map(({ s0, s1, hole }) => ({
    eave, hole, tops: topsBetween(tops, s0, s1), part: { ...part, length: s1 - s0, at: (s, y, d) => part.at(s0 + s, y, d) },
  }))) : parts)

/** Walls around a yard inside the outline, as facades. Short walls and slopes keep the plain face of `courtWalls`. */
function courtyard(roof, walls) {
  return courtWalls(roof, walls).flatMap(({ points: [a, b, c, d], normal: [nx, , nz] }) => {
    // Windows expect a wall that runs with its outside on the same hand as in an outline.
    const [from, to] = (b[0] - a[0]) * nz - (b[2] - a[2]) * nx < 0 ? [a, b] : [b, a]
    const length = Math.hypot(to[0] - from[0], to[2] - from[2])
    if (length < 2.2 || Math.abs(c[1] - d[1]) > 0.3) return []
    const r = [(to[0] - from[0]) / length, (to[2] - from[2]) / length]
    // Just in front of the plain wall.
    const frame = wallFrame([from[0] + nx * COURT, from[2] + nz * COURT], r, [nx, nz])
    return [{ wall: { ...frame, length }, eave: Math.min(c[1], d[1]) }]
  })
}

/** The usual height of the walls: the eave of most of the outline. */
function mainEave(walls, eaves) {
  const order = walls.map((w, i) => [eaves[i], w.length]).sort((a, b) => a[0] - b[0])
  let left = order.reduce((sum, [, l]) => sum + l, 0) / 2
  return order.find(([, l]) => (left -= l) <= 0)?.[0] ?? eaves[0]
}

/**
 * Builds with the base at height 0. `ground(x, z)` is the terrain height above the base.
 * `near` adds small parts only. Random choices are made in the same order at both
 * levels, so a building does not change when the player comes closer. Choices
 * for near parts only, such as chimneys, must come last.
 * `signs` are street signs from `City.signsOf`. `building.front` is the description from data/fronts, if there is one,
 * and `texts` has the places of its real names on the text sheet.
 * With `plainRest`, a wall without a description has no frames and trims, because in the town it looks at a yard.
 */
export function addBuilding(ctx, building, { buildings, roads, near, signs = [], texts, plainRest = false, ground = () => 0 }) {
  const random = rng(building.id)
  const others = buildings.filter((b) => b.id !== building.id)
  const mapped = simplify(building.ring)
  if (mapped.length < 3) return
  const ring = offset(mapped, building.step ?? 0)
  const walls = ring.map((_, i) => wallOf(ring, i))
  const roof = building.roof && measuredRoof(withCorners(building.roof, building.front?.roof?.corners))
  const tops = roof && walls.map((wall) => wallTop(roof, wall))
  const eaves = tops?.map((pieces) => pieces.reduce((low, p) => Math.min(low, p.y0, p.y1), Infinity)).map((y) => (y < Infinity ? y : 0))
  const style = styleOf(building, random, eaves ? mainEave(walls, eaves) : building.front?.roof?.eave)
  const described = new Map(building.front?.walls?.map((front) => {
    // A wall is known by its left end, which is where its edge ends.
    const [x, z] = building.ring[front.ringPoint]
    return [walls.findIndex((_, i) => Math.hypot(edge(mapped, i).b[0] - x, edge(mapped, i).b[1] - z) < 0.01), front]
  }))
  const shared = ring.map((_, i) => sharedWith(ring, i, others))
  const free = ring.map((_, i) => i).filter((i) => !shared[i])

  style.groundTop = style.levels > 1 ? Math.min(4.3, (style.eave / style.levels) * 1.12) : style.eave
  style.upper = style.levels > 1 ? (style.eave - style.groundTop - 0.5) / (style.levels - 1) : 0
  const wallColour = rgb(style.wall)
  const groundColour = rgb(style.ground)
  const trim = rgb(style.trim)
  const frame = rgb(style.frame)
  const plinth = rgb(style.plinth)
  const skin = skinsOf(style)
  // Choices for near parts only, so that they do not change what the far version shows.
  const small = rng(building.id + 7)
  const anyPipe = small.pick(PIPES)
  const pipe = style.pipe ? rgb(style.pipe) : anyPipe
  const shopColour = small.pick(SHOP_COLOURS)
  const known = shopsIn(building.ring)
  let boards = 0
  // A plinth ends below the ground floor windows.
  const plinthTop = Math.min(style.plinthHeight, style.groundKind === 'window' ? 0.62 : 0.36)
  const timber = style.finish === 'wood'
  const plate = timber ? DARK_PLATE : WHITE_PLATE
  let numbered = false

  const limit = (i) => Math.min(eaves ? eaves[i] : style.eave, style.levels > 1 ? style.groundTop : Infinity)
  const passages = measuredPassages(building.passages, ring, ground, limit)
  for (const passage of passages) addPassage(ctx, passage, { ground, colour: groundColour, near })

  walls.forEach((whole, i) => {
    if (described.has(i)) return describedFacade(whole, i, described.get(i))
    const parts = tops?.[i].length ? spansOf(whole, tops[i]) : [{ part: whole, eave: eaves ? eaves[i] : style.eave, tops: [] }]
    const pieces = cutParts(parts, holesOf(whole, i, passages))
    const high = pieces.filter((p) => !p.hole && p.eave > 2.8 && p.part.length > 2.2)
    for (const { part, eave, tops: top, hole } of pieces) {
      facade(part, i, eave, top, signs.filter((sign) => sign.wall === i && part === high.at(sign.end ? -1 : 0)?.part), hole?.top)
    }
  })
  if (roof) for (const { wall, eave } of courtyard(roof, walls)) facade(wall, null, eave, [])

  /** The part of a wall between its top edge and the roof. */
  function slopes(wall, eave, top) {
    ctx.plaster.surface = skin.gable
    for (const { s0, s1, y0, y1 } of top) {
      if (Math.max(y0, y1) > eave + 0.01) ctx.plaster.poly([wall.at(s0, eave), wall.at(s1, eave), wall.at(s1, y1), wall.at(s0, y0)], [wall.n[0], 0, wall.n[1]], wallColour)
    }
  }

  function describedFacade(wall, i, front) {
    // Its own random values, so that a new window on one wall does not change the other walls.
    const own = rng(building.id + 101 * (i + 1))
    const street = style.dark ? null : streetInFront(edge(ring, i), { roads, buildings: others })
    const lit = (shop) => (style.dark ? 0 : own() < (shop ? 0.88 : 0.5) ? (shop ? LIT : own.range(0.35, 1)) : 0.015)
    const look = { wall: wallColour, trim, frame, plinth, door: style.door, surround: style.surround, panes: style.panes, seed: style.seed, skin, pipe, texts, shops: known, dark: style.dark, roof: rgb(style.roof), roofSkin: surfaceValue(style.roofKind, style.seed) }
    const { taken, doors, top, plinthTop } = addDescribedWall(ctx, wall, front, { near, usual: style.eave, tops: tops?.[i], look, roofAt: roof ? roof.height : simpleRoof(ring, free, style).height, ground, random: own, lit, holes: holesOf(wall, i, passages) })
    if (street && !front.lamps) facadeLights(ctx, wall, style.groundTop, street.light, style, own)
    if (!near) return
    const [door] = doors
    if (street && building.number && !numbered && door) {
      const [s, y] = [door.s - door.w / 2 - 0.45, Math.min(door.y + 2.2, top - 0.1)]
      numberPlate(ctx.paint, { ...wall, at: (a, h, d) => wall.at(a, h, d + door.out) }, building.number, s, y, plate)
      taken.push([s - 0.35, s + 0.35, y, y + 0.25])
      numbered = true
    }
    hangNames(ctx, wall, signs.filter((sign) => sign.wall === i), taken, { ground, top, plinthTop, plate })
  }

  /** `free` is the height of a passage that takes the whole width of this piece of wall. */
  function facade(wall, i, eave, top, names = [], free) {
    const out = [wall.n[0], 0, wall.n[1]]
    const { levels, groundTop, upper } = storeys(style, eave)
    const plain = (y0, y1, colour, s0 = 0, s1 = wall.length, surface = skin.wall) => {
      ctx.plaster.surface = surface
      ctx.plaster.poly([wall.at(s0, y0), wall.at(s1, y0), wall.at(s1, y1), wall.at(s0, y1)], out, colour, undefined, [0, 0, 0.55, 0.55])
    }
    ctx.plaster.surface = skin.plinth
    if (free === undefined) foundation(ctx, wall, ground, plinth)
    slopes(wall, eave, top)
    if (eave < 0.05) return
    if (shared[i] || wall.length < 2.2 || eave < 2.1) {
      plain(free ?? 0, groundTop, groundColour, 0, wall.length, shared[i] ? skin.back : skin.wall)
      if (eave > groundTop) plain(groundTop, eave, wallColour, 0, wall.length, shared[i] ? skin.back : skin.wall)
      return
    }
    // Named houses were matched to photos of the square. Their other sides have shops but no lamps of their own.
    const front = i === null || style.dark || style.blank ? null : facesSquare(ring, i) ? SQUARE : streetInFront(edge(ring, i), { roads, buildings: others })
    const lamps = front && (!style.known || front === SQUARE)
    const shops = front?.shops
    const bays = Math.max(1, Math.round(wall.length / style.bay))
    const step = wall.length / bays
    const door = Math.floor(random() * bays)
    const doors = []
    // Parts of the wall where a street sign has no room: [s0, s1, y0, y1].
    const taken = []
    const pedimentBays = front && style.pediment && bays >= style.pediment + 2 ? style.pediment : 0

    for (let level = 0; level < levels; level++) {
      const y0 = level ? groundTop + (level - 1) * upper : 0
      const y1 = level === levels - 1 ? eave : level ? y0 + upper : groundTop
      const colour = level ? wallColour : groundColour
      if (!level && free !== undefined) {
        plain(free, y1, colour)
        continue
      }
      for (let k = 0; k < bays; k++) {
        const s = (k + 0.5) * step
        const cell = { s0: k * step, s1: (k + 1) * step, y0, y1 }
        const o = level ? { s, w: Math.min(style.wide, step * 0.6), y: y0 + upper * 0.26, h: Math.min(2.05, upper * style.tall) } : groundOpening(style, s, step, groundTop, shops)
        const [gx, , gz] = wall.at(s, 0, 0.4)
        const soil = ground(gx, gz)
        // A door needs level ground in front of it.
        const isDoor = level === 0 && k === door && soil > -0.45 && soil + 2.3 < groundTop
        if (isDoor) {
          const y = Math.max(0, soil) + 0.12
          Object.assign(o, { w: Math.min(1.5, step * 0.6), y, h: Math.min(groundTop * 0.68, groundTop - y - 0.12), arch: style.groundKind === 'arch', solid: rgb(style.door).map((c) => c * DOOR_LIGHT) })
          o.light = !o.arch && o.h > 2.35 ? o.h - 2.05 : 0
          doors.push([o.s - o.w / 2, o.s + o.w / 2])
        }
        const shop = level === 0 && !isDoor && style.groundKind !== 'window'
        const kind = shop && shops ? kindAt(known, gx, gz) : null
        const chosen = random() < (shop ? 0.88 : front ? 0.5 : 0.4) ? (shop ? LIT : random.range(0.35, 1)) : 0.015
        // All windows of a shop that we know are lit together.
        const on = kind ? LIT : chosen
        if (!isDoor && (style.blank || o.y < soil + 0.2 || o.h < 0.4)) {
          plain(y0, y1, colour, cell.s0, cell.s1)
          continue
        }
        if (near && level === 0) o.archTrim = o.arch ? trim : null
        o.wet = 0.9
        ctx.plaster.surface = skin.wall
        // A negative light is a shop that is closed.
        // A shop that no source knows shows gifts, and has no word on its sign.
        opening(ctx, wall, cell, o, colour, style.dark ? 0 : shop && shops && on < 0.5 ? -0.12 : on, shop && shops ? () => shopSeed(kind ?? 'gifts', random()) : random)
        const lit = shop && shops && on > 0.5
        const awningColour = lit && random() < 0.4 ? random.pick(AWNINGS) : null
        if (lit) {
          const [x, , z] = wall.at(s, 0, 1.5)
          ctx.field.add(x, Math.max(0, soil) + 1.5, z, '#ffb060', 1.9, 6)
        }
        if (!near || plainRest) continue
        taken.push(outline(o, { shop: shop && shops, shutters: style.shutters && level === 0, hood: style.known && level === 1, deep: !style.known && /boards|ears/.test(style.surround) }))
        ctx.plaster.surface = skin.trim
        if (isDoor) {
          panelDoor(ctx, wall, o, rgb(style.door), soil)
          if (!o.arch && (!shops || style.groundKind === 'window')) surround(ctx, wall, { ...o, y: o.y + 0.02 }, trim, timber ? 'door boards' : 'door')
          if (front && building.number && !numbered) {
            const [s, y] = [o.s + o.w / 2 + 0.45, Math.min(2.25 + o.y, groundTop - 0.5)]
            numberPlate(ctx.paint, wall, building.number, s, y, plate)
            taken.push([s - 0.35, s + 0.35, y, y + 0.25])
            numbered = true
          }
        } else {
          const dark = shop || (style.known && style.frame === '#3b3a36')
          sash(ctx, wall, o, dark ? shopColour : frame, shop ? (o.w > 2 ? 'wideShop' : 'shop') : style.panes)
        }
        if (shop && shops && !o.arch && !awningColour) {
          const text = boards++ % 2 || !kind ? null : wordOf(kind, small.pick)
          shopfront(ctx, wall, o, shopColour, text)
          if (boards === 1 && text) {
            hangingSign(ctx, wall, k * step, Math.min(groundTop - 0.75, 3), shopColour, text)
            taken.push([k * step - 0.4, k * step + 0.4, 0, groundTop])
          }
        }
        if (!isDoor && (level || style.groundKind === 'window')) {
          if (style.known) windowTrim(ctx, wall, o, trim, level === 1 && front ? style.hood : null)
          else {
            surround(ctx, wall, o, trim, style.surround)
            if (style.shutters && level === 0) shutters(ctx, wall, o, rgb(style.shutters))
          }
        }
        if (awningColour) awning(ctx, wall, o, awningColour)
      }
    }
    if (free !== undefined) return
    if (lamps) facadeLights(ctx, wall, groundTop, front.light, style, random)
    base(ctx, wall, plinthTop, doors, plinth, skin.plinth, near)
    if (!near || plainRest) return

    for (let s = step * 0.5; s < wall.length; s += step * 2) {
      if (plinthTop > 0.45 && !doors.some(([a, b]) => s > a - 0.5 && s < b + 0.5)) cellarWindow(ctx, wall, s, plinthTop - 0.36, 0.55, 0.24, 0.09)
    }
    ctx.plaster.surface = skin.trim
    const [low, high] = [0, wall.length].map((s) => {
      const [x, , z] = wall.at(s, 0, 0.3)
      return Math.max(-1.5, ground(x, z))
    })
    downpipe(ctx, wall, 0.3, low, eave - 0.2, pipe)
    if (wall.length > 14) downpipe(ctx, wall, wall.length - 0.3, high, eave - 0.2, pipe)
    if (timber) cornerBoards(ctx, wall, plinthTop, eave - 0.2, trim)
    if (style.quoins && front) quoins(ctx, wall, plinthTop + 0.05, eave - 0.45, trim)
    if (style.dentils && front) dentils(ctx, wall, eave - 0.3, trim)
    if (style.pilasters && front) {
      for (let k = 0; k <= bays; k++) {
        const s = Math.max(0.42, Math.min(wall.length - 0.42, k * step))
        const w = 0.24
        ctx.plaster.box(wall, s - w, s + w, groundTop + 0.3, style.eave - 0.55, 0, 0.12, trim)
        ctx.plaster.box(wall, s - w - 0.08, s + w + 0.08, style.eave - 0.55, style.eave - 0.3, 0, 0.18, trim)
        ctx.plaster.box(wall, s - w - 0.06, s + w + 0.06, groundTop + 0.3, groundTop + 0.6, 0, 0.17, trim)
      }
    }
    if (names.length) {
      const end = wall.length
      const corner = timber ? 0.2 : style.quoins ? 0.56 : 0
      const pipes = [0.3, ...(end > 14 ? [end - 0.3] : [])]
      taken.push([0, corner, 0, eave], [end - corner, end, 0, eave], ...pipes.map((s) => [s - 0.18, s + 0.18, 0, eave]))
      // On a slope a sign can hang on the masonry below the plinth, which stands out from the wall.
      taken.push([0, end, plinthTop - 0.4, plinthTop + 0.07])
      // The moulding between the storeys hides what is just above it from a person below. Pilasters stand on it.
      if (style.levels > 1 && !timber && !style.modern) taken.push([0, end, groundTop - 0.17, groundTop + 0.3])
      if (style.pilasters) taken.push([0, end, groundTop, eave])
      hangNames(ctx, wall, names, taken, { ground, top: eave - 0.42, plinthTop, plate })
    }
    if (pedimentBays) {
      const width = pedimentBays * step + 0.4
      const s = wall.length / 2
      const [y, rise] = [style.eave + 0.42, width * 0.17]
      gable(ctx, wall, s, width, y, rise, 0.5, wallColour, trim)
      // Its back shows above the roof from a high place.
      ctx.plaster.poly([wall.at(s - width / 2, y), wall.at(s + width / 2, y), wall.at(s, y + rise)], [-wall.n[0], 0, -wall.n[1]], wallColour)
      ctx.plaster.box(wall, s - 0.4, s + 0.4, style.eave + 0.42 + width * 0.05, style.eave + 0.42 + width * 0.1, 0.2, 0.4, trim)
    }
  }

  // A described wall has its own cornice and bands.
  const skip = (i) => Boolean(shared[i]) || described.has(i)
  if (near) {
    ctx.plaster.surface = skin.trim
    if (style.levels > 1 && !timber && !style.modern) {
      const low = (i) => skip(i) || (eaves && eaves[i] < style.groundTop + 0.3)
      const y = style.groundTop
      moulding(ctx.plaster, ring, [[0, y - 0.16], [0.16, y - 0.06], [0.16, y + 0.12], [0, y + 0.14]], trim, low)
      moulding(ctx.snow, ring, [[0.17, y + 0.12], [0.15, y + 0.17], [0, y + 0.2]], SNOW, low)
    }
  }
  ctx.roof.surface = surfaceValue(style.roofKind, style.seed)
  if (roof) {
    addMeasuredRoof(ctx, roof, walls, tops, skip, style, skin, near, random)
    ctx.plaster.surface = ctx.roof.surface = 0
    return
  }
  const e = style.eave
  ctx.plaster.surface = skin.trim
  if (near) {
    moulding(ctx.plaster, ring, [[0, e - 0.42], [0.1, e - 0.36], [0.12, e - 0.12], [0.34, e], [0.42, e + 0.14], [0.55, e + 0.2], [0.55, e + 0.34]], trim, skip)
    if (style.attic) moulding(ctx.plaster, ring, [[0.1, e + 0.3], [0.1, e + 1.3], [0.2, e + 1.36], [0.2, e + 1.52], [-0.2, e + 1.52], [-0.2, e + 0.2]], trim, skip)
  } else {
    moulding(ctx.plaster, ring, [[0, e - 0.3], [0.45, e], [0.45, e + 0.2]], trim, skip)
  }
  addRoof(ctx, ring, free, style, skin, near, random)
  ctx.plaster.surface = skin.trim
  if (style.turret) addTurret(ctx, style)
  ctx.plaster.surface = ctx.roof.surface = 0
}

/** Street signs in the free places of a wall. `top` is the lower edge of its cornice. */
function hangNames(ctx, wall, names, taken, { ground, top, plinthTop, plate }) {
  for (const { name, end: far } of names) {
    const aim = far ? wall.length - FROM_CORNER : FROM_CORNER
    const [x, , z] = wall.at(aim, 0, 0.4)
    const place = freePlace({ length: wall.length, taken, aim, soil: ground(x, z), top }, name)
    if (!place) continue
    streetSign(ctx.paint, wall, name, place, place.y < plinthTop ? PLINTH : 0, plate)
    taken.push([place.s - 2, place.s + 2, place.y, place.y + place.height])
  }
}

/** The part of a wall that an opening takes with its frame: [s0, s1, y0, y1]. */
function outline(o, { shop, shutters, hood, deep }) {
  const side = o.w / 2 + (shutters ? 0.2 + o.w * 0.48 : 0.28)
  const above = (o.arch ? o.w / 2 + 0.22 : shop ? 0.55 : 0.3) + (hood ? 0.6 : 0)
  return [o.s - side, o.s + side, o.y - (deep || shop ? 0.32 : 0.14), o.y + o.h + above]
}

/** The surface of each part of a house, for the plaster mesh. */
function skinsOf({ surface, gable: top, side, plinthSurface, seed, finish }) {
  return {
    wall: surfaceValue(surface, seed),
    gable: surfaceValue(top ?? surface, seed),
    // A wall that stood against a neighbour never got its fine plaster.
    back: surfaceValue(side ?? (finish === 'wood' ? surface : seed < 0.3 ? SURFACE.brick : SURFACE.roughcast), seed),
    plinth: surfaceValue(plinthSurface, seed),
    trim: surfaceValue(SURFACE.plaster, 0.01),
  }
}

/** The plinth of one wall, with gaps for doors. */
function base(ctx, wall, top, doors, colour, surface, near) {
  if (top < 0.1) return
  ctx.plaster.surface = surface
  const { n, r, at } = wall
  const out = [n[0], 0, n[1]]
  const d = PLINTH
  const ends = [-d, ...doors.flatMap(([a, b]) => [a - 0.14, b + 0.14]), wall.length + d]
  for (let k = 0; k < ends.length; k += 2) {
    const [s0, s1] = [ends[k], ends[k + 1]]
    if (s1 - s0 < 0.05) continue
    ctx.plaster.poly([at(s0, 0, d), at(s1, 0, d), at(s1, top, d), at(s0, top, d)], out, colour)
    if (!near) continue
    ctx.plaster.poly([at(s0, top, d), at(s1, top, d), at(s1, top + 0.05, 0), at(s0, top + 0.05, 0)], [n[0] * 0.5, 0.87, n[1] * 0.5], colour)
    ctx.plaster.poly([at(s0, 0, 0), at(s0, 0, d), at(s0, top, d), at(s0, top + 0.05, 0)], [-r[0], 0, -r[1]], colour)
    ctx.plaster.poly([at(s1, 0, 0), at(s1, 0, d), at(s1, top, d), at(s1, top + 0.05, 0)], [r[0], 0, r[1]], colour)
    ctx.snow.poly([at(s0, top + 0.012, d), at(s1, top + 0.012, d), at(s1, top + 0.065, 0), at(s0, top + 0.065, 0)], [n[0] * 0.5, 0.87, n[1] * 0.5], SNOW)
  }
}

/** Plain masonry between the base and lower ground beside the wall. */
function foundation(ctx, wall, ground, colour) {
  const parts = Math.max(1, Math.round(wall.length / 6))
  let low = 0
  for (let k = 0; k <= parts; k++) {
    const [x, , z] = wall.at((k / parts) * wall.length, 0, 0.2)
    low = Math.min(low, ground(x, z))
  }
  if (low > -0.02) return
  ctx.plaster.poly([wall.at(-0.09, low - 0.4, 0.09), wall.at(wall.length + 0.09, low - 0.4, 0.09), wall.at(wall.length + 0.09, 0, 0.09), wall.at(-0.09, 0, 0.09)], [wall.n[0], 0, wall.n[1]], colour)
  ctx.plaster.poly([wall.at(-0.09, 0, 0.09), wall.at(wall.length + 0.09, 0, 0.09), wall.at(wall.length, 0), wall.at(0, 0)], [0, 1, 0], colour)
}

function addMeasuredRoof(ctx, roof, walls, tops, skip, style, skin, near, random) {
  const colour = rgb(style.roof)
  for (const { points, normal } of roof.faces) {
    // Snow stays on flat roofs.
    if (normal[1] > 0.985) ctx.snow.concave(points, normal, SNOW)
    else ctx.roof.concave(points, normal, colour)
  }
  ctx.plaster.surface = skin.gable
  for (const { points, normal } of courtWalls(roof, walls)) ctx.plaster.concave(points, normal, rgb(style.wall))
  if (style.steps?.surface) ctx.plaster.surface = surfaceValue(SURFACE[style.steps.surface], style.seed)
  for (const { points, normal } of roof.steps) ctx.plaster.concave(points, normal, rgb(style.steps?.colour ?? style.wall))
  const trim = rgb(style.trim)
  ctx.plaster.surface = skin.trim
  walls.forEach((wall, i) => {
    if (skip(i)) return
    for (const { s0, s1, y0, y1 } of tops[i]) {
      const pitch = (y1 - y0) / (s1 - s0)
      if (Math.abs(pitch) > 0.1 || Math.min(y0, y1) < 2 || s1 - s0 < 0.6) continue
      // Many roof edges are not quite level, and the cornice stays under them.
      const eaves = { ...wall, at: (s, y, d) => wall.at(s, y + y0 + pitch * (s - s0), d) }
      ctx.plaster.box(eaves, s0 - 0.2, s1 + 0.2, -0.24, 0.03, -0.1, 0.28, trim)
      if (near) {
        // Its ends would lie in the plane of the next wall.
        ctx.plaster.box(eaves, s0 + 0.012, s1 - 0.012, -0.4, -0.24, 0, 0.13, trim)
        ctx.snow.box(eaves, s0 - 0.17, s1 + 0.17, 0.03, 0.13, -0.1, 0.25, SNOW)
      }
    }
  })
  if (!near) return
  if (style.chimneys) return style.chimneys.forEach((c) => namedChimney(ctx, c, roof.height(...c.at) ?? style.eave))
  if (style.levels < 2) return
  const steep = roof.faces.filter(({ normal }) => normal[1] < 0.95)
  for (let n = 0; n < Math.min(3, steep.length); n++) {
    const { ring } = random.pick(steep)
    const [x, z] = [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length)
    const h = roof.height(x, z)
    if (h !== null) chimney(ctx, x, h, z)
  }
}

function chimney(ctx, x, y, z) {
  chimneyStack(ctx, x, y - 0.8, z, 2.4, '#8f4f3c', SURFACE.brick)
}

/** A chimney from data/fronts. `h` is its height above the roof. */
function namedChimney(ctx, { at: [x, z], w, h, colour }, y) {
  chimneyStack(ctx, x, y - 0.8, z, h + 0.8, colour ?? '#8f4f3c', colour ? SURFACE.plaster : SURFACE.brick, w)
}

function chimneyStack(ctx, x, foot, z, height, colour, surface, w = 0.95) {
  const d = w * 0.68
  ctx.plaster.surface = surfaceValue(surface, 0.5)
  const m = new THREE.Matrix4().makeRotationY(heading(1, 0)).setPosition(x, foot + height / 2, z)
  ctx.plaster.add(new THREE.BoxGeometry(w, height, d), m, rgb(colour))
  ctx.snow.add(new THREE.BoxGeometry(w + 0.15, 0.16, d + 0.15), m.clone().setPosition(x, foot + height + 0.05, z), SNOW)
}

function groundOpening(style, s, step, top, shops) {
  if (style.groundKind === 'arch') return { s, w: Math.min(1.9, step * 0.62), y: 0.75, h: top * 0.4, arch: true }
  if (style.groundKind === 'shop' && shops) return { s, w: Math.min(2.2, step * 0.72), y: 0.7, h: top * 0.62 }
  return { s, w: Math.min(1.25, step * 0.5), y: 1.1, h: top * 0.46 }
}

function awning(ctx, wall, o, colour) {
  const [l, r, y] = [o.s - o.w / 2 - 0.15, o.s + o.w / 2 + 0.15, o.y + o.h + 0.25]
  const [a, b, c, d] = [wall.at(l, y, 0.03), wall.at(r, y, 0.03), wall.at(r, y - 0.42, 1.05), wall.at(l, y - 0.42, 1.05)]
  ctx.fabric.poly([a, b, c, d], [wall.n[0] * 0.4, 0.92, wall.n[1] * 0.4], colour)
  ctx.fabric.poly([d, c, wall.at(r, y - 0.66, 1.05), wall.at(l, y - 0.66, 1.05)], [wall.n[0], 0, wall.n[1]], colour)
  const lift = (p) => [p[0], p[1] + 0.05, p[2]]
  ctx.snow.poly([a, b, c, d].map(lift), [wall.n[0] * 0.4, 0.92, wall.n[1] * 0.4], SNOW)
}

function facadeLights(ctx, wall, groundTop, power, style, random) {
  const count = Math.max(1, Math.round(wall.length / 6))
  for (let k = 0; k < count; k++) {
    const [x, , z] = wall.at(((k + 0.5) / count) * wall.length, 0, 1.1)
    ctx.field.add(x, groundTop + 0.8, z, random.pick(['#ffc98a', '#ffd9a8', '#ffc079']), power, 13)
  }
}

/** The measures of a roof that no survey has seen. */
function simpleRoof(ring, free, style) {
  const eaves = free.length ? offset(ring, 0.5) : ring
  const base = style.eave + 0.3
  const slope = style.slope ?? 0.72
  const cap = style.rise ?? Math.min(5.4, 2.2 + style.eave * 0.26)
  return { eaves, base, slope, cap, height: (x, z) => base + (roofHeight(eaves, free, slope, cap, x, z) || 0) }
}

function addRoof(ctx, ring, free, style, skin, near, random) {
  const { eaves, base, slope, cap, height } = simpleRoof(ring, free, style)
  const colour = rgb(style.roof)
  const faces = roofFaces(eaves, free, slope, cap, near ? FINE_GRID : COARSE_GRID)
  for (const face of faces) {
    const points = face.points.map(([x, y, z]) => [x, y + base, z])
    // A flat top has the shape of the outline, which can have corners that point inwards.
    if (face.edge === -1) ctx.roof.concave(points, faceNormal(points), colour)
    else ctx.roof.poly(points, faceNormal(points), colour)
  }
  // Gable walls fill the gap between the eaves line and the roof at shared walls.
  ctx.plaster.surface = skin.back
  ring.forEach((_, i) => {
    if (free.includes(i)) return
    const wall = wallOf(ring, i)
    for (const { s0, s1, y0, y1 } of gableUnder(faces, wall)) {
      ctx.plaster.poly([wall.at(s0, style.eave), wall.at(s1, style.eave), wall.at(s1, base + y1), wall.at(s0, base + y0)], [wall.n[0], 0, wall.n[1]], rgb(style.wall))
    }
  })
  if (!near) return
  if (style.chimneys) return style.chimneys.forEach((c) => namedChimney(ctx, c, height(...c.at)))
  const xs = ring.map((p) => p[0])
  const zs = ring.map((p) => p[1])
  for (let n = 0, tries = 0; n < 3 && tries < 30; tries++) {
    const [x, z] = [random.range(Math.min(...xs), Math.max(...xs)), random.range(Math.min(...zs), Math.max(...zs))]
    const h = roofHeight(eaves, free, slope, cap, x, z)
    if (!inside(ring, x, z) || h < cap * 0.6) continue
    n++
    chimney(ctx, x, base + h, z)
  }
}

/** Rooftop lantern on the corner towards the river. */
function addTurret(ctx, { turret: [x, z], eave, trim }) {
  const m = new THREE.Matrix4().makeTranslation(x, eave + 2.4, z)
  ctx.plaster.add(new THREE.CylinderGeometry(2.3, 2.5, 4.4, 12), m, rgb(trim))
  ctx.plaster.add(new THREE.CylinderGeometry(2.75, 2.45, 0.4, 24), m.clone().setPosition(x, eave + 4.7, z), rgb(trim))
  ctx.snow.add(new THREE.ConeGeometry(2.7, 0.9, 24), m.clone().setPosition(x, eave + 5.3, z), SNOW)
  for (let k = 0; k < 12; k++) {
    const a = ((k + 0.5) / 12) * Math.PI * 2
    const [n0, n1] = [Math.sin(a), Math.cos(a)]
    const at = (s, y) => [x + n0 * 2.36 + n1 * s, eave + y, z + n1 * 2.36 - n0 * s]
    ctx.window.poly([at(-0.4, 1.4), at(0.4, 1.4), at(0.4, 3.8), at(-0.4, 3.8)], [n0, 0, n1], [1, 1, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], [0.8, 2.4, k / 12, 1.4])
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2
    ctx.plaster.add(new THREE.ConeGeometry(0.16, 1.7, 8), m.clone().setPosition(x + Math.sin(a) * 2.4, eave + 5.8, z + Math.cos(a) * 2.4), rgb(trim))
  }
  ctx.field.add(x + 3.2, eave + 2, z - 1.5, '#e4ecff', 9, 10)
}

export function faceNormal([a, ...rest]) {
  for (let i = 1; i < rest.length; i++) {
    const [b, c] = [rest[i - 1], rest[i]]
    const n = [
      (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
      (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
      (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
    ]
    const length = Math.hypot(...n)
    if (length < 1e-6) continue
    const k = (n[1] < 0 ? -1 : 1) / length
    return n.map((v) => v * k)
  }
  return [0, 1, 0]
}
