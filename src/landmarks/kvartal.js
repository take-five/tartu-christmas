import { MALL } from '../city/facade/shopKinds.js'
import { rgb } from '../geo/MeshBuilder.js'
import { offset } from '../geo/polygon.js'
import { SNOW } from '../city/building.js'
import { wallOf } from '../city/facade.js'
import { surfaceValue } from '../city/wallSurfaces.js'
import { rng } from '../random.js'
import { face, flat, footing, roomLights } from './parts/building.js'
import { WIDE } from './parts/glyphs.js'
import { lettering } from './parts/lettering.js'
import { recessed } from './parts/shapes.js'
import { hollowed } from '../rooms/hollow.js'
import { roomsOf } from '../rooms/list.js'
import { glassCorner, openFront } from './kvartal/entrances.js'
import { lightCurtain } from './kvartal/fairyLights.js'
import { BLACK, FINISH, FRAME, MIRROR, RED, ROOF, STEEL, STRIP, WHITE, framed, shell } from './kvartal/look.js'
import { topFloors } from './kvartal/topFloors.js'
import { turuFront } from './kvartal/turuFront.js'

// Shopping centre whose fronts look like rows of narrow houses. The front to Turu street follows an evening
// photo of 2026, and the front to Riia street an older one. No photo shows the backs, and they repeat the same houses.
// Heights are scene heights, because the street rises by 3 m along the canopy.
export const ids = [317128512]
/** Tops of the windows: three floors above the canopy and two below it. */
const TOPS = [14.8, 11.5, 7.9]
const CANOPY = { reach: 14.5, top: 5.7, low: 5, wall: 4.4, from: 1.2, to: 79 }
const WEDGE = { from: -9.2, top: 6.85 }

const SOFFIT = rgb('#c9c3b8')
const GLASS_ROOF = rgb('#6c8496')
const LIME = [0.95, 1, 0.22]

// Houses from the corner with Turu street: end, finish, top, distance in front of the wall, windows in one floor, window width.
const FIRST = [
  [3.2, 'pale', 16.9, 0.3, 1, 2.2], [9.1, 'brick', 16.5, 0, 3, 0.95], [12.6, 'copper', 16.9, 0.35, 1, 1.9], [16, 'brick', 16.7, 0.15, 1, 0.95],
  [18.9, 'copper', 16.4, 0, 1, 1.9], [23.2, 'pale', 16.7, 0.35, 2, 1], [27.1, 'copper', 16.4, 0, 1, 1.8], [32.4, 'pale', 16.6, 0.3, 4, 0.55],
]
const SECOND = [[7, 'copper', 17.3, 0.3, 1, 1.4], [11, 'pale', 16.8, 0, 3, 0.5], [16.6, 'copper', 17.1, 0.35, 2, 0.8], [22.4, 'brick', 16.8, 0, 2, 1], [26.8, 'dark', 16.5, 0.2, 3, 0.8], [31.3, 'pale', 16.7, 0, 1, 1.8]]
const SIDE = [[1.3, 'pale', 16.5, 0, 0, 0], [4.2, 'copper', 16.6, 0.2, 1, 2], [9.6, 'pale', 16.8, 0, 1, 2.2], [15, 'copper', 17.3, 0.3, 1, 2.8]]

/** Metres of the wall to Aleksandri street that belong to the glass corner, and the house after it with the stairs behind its windows. */
const [CORNER, STAIRS] = [7, 6.6]
/** The door in the dark part, from here to its end, and the wall above it. */
const RIIA_DOOR = { from: 24.6, top: -1.1 }

/** The hall lies lower than the street, so the ground of the town has a hole there. The glass of the shops stands a little outside the outline of the hall. */
export const cellars = () => roomsOf(ids[0]).map(({ ring }) => offset(ring, 0.15))

export function build(ctx, site) {
  const { far, ring, ground } = site
  const random = rng(ids[0])
  const { low } = footing(site)
  const wallFrom = (i) => wallOf(ring, i)
  const rooms = roomsOf(ids[0])
  const room = { rooms, ring, ground, far }
  ctx.colliders.push({ ring, hollow: hollowed([ring], rooms) })

  // The map ring turns so that the corner with Turu street is the far end of each wall on Riia street.
  houses(wallFrom(11), mirrored(FIRST), 'canopy')
  middle(wallFrom(9))
  houses(wallFrom(8), mirrored(SIDE), 'canopy')
  houses(wallFrom(7), mirrored(SECOND), 'canopy')
  aleksandri(wallFrom(4))
  for (const i of [17, 0, 2, 6]) houses(wallFrom(i), row(wallFrom(i).length), 'plain')
  glassCorner(ctx, wallFrom(5), wallFrom(4), CORNER, room)
  for (const i of [1, 3, 10]) wallPart(wallFrom(i), 0, wallFrom(i).length, low - 0.5, ROOF - 0.45, FINISH.dark)
  wallPart(wallFrom(5), 0, wallFrom(5).length, 7.4, ROOF - 0.45, FINISH.pale)
  roofs()
  canopy(wallFrom(11))
  turuFront(ctx, wallFrom(12), { far, ground, random, room })
  topFloors(ctx, wallFrom(12), { far, random })

  function wallPart(wall, s0, s1, y0, y1, { colour, surface }, d = 0) {
    ctx.plaster.surface = surfaceValue(surface, 0.4)
    face(ctx.plaster, wall, s0, s1, y0, y1, colour, d)
    ctx.plaster.surface = 0
  }

  function houses(wall, list, foot) {
    let s0 = 0
    for (const [end, finish, top, out, count, width] of list) {
      const s1 = Math.min(end, wall.length)
      house(wall, s0, s1, { ...FINISH[finish], top, out, count, width, foot })
      s0 = s1
    }
  }

  function house(wall, s0, s1, { top, out, count, width, foot, low: from = low - 0.5, ...finish }) {
    shell(ctx, wall, s0, s1, { ...finish, top, out, low: from, far })
    if (count) for (const y of TOPS) windows(wall, s0, s1, y - 2, y, count, width, out, { lit: 0.3, relief: foot === 'canopy' })
    if (foot === 'plain') return count && windows(wall, s0, s1, 2.6, 4.6, count, width, out, { lit: 0.35 })
    // Tall lit windows of the shops, on two floors.
    const wide = Math.max(width, (s1 - s0) * 0.62 / Math.max(1, Math.min(count, 2)))
    const [x, , z] = wall.at((s0 + s1) / 2, 0, 1)
    const floor = ground(x, z)
    windows(wall, s0, s1, floor + 3.9, 3.9, Math.max(1, Math.min(count, 2)), Math.min(wide, s1 - s0 - 0.5), out, { lit: 0.8, levels: [0.7, 1], relief: true, behind: MALL })
    windows(wall, s0, s1, floor + 0.25, Math.min(floor + 3, 3.5), Math.max(1, Math.min(count, 2)), Math.min(wide, s1 - s0 - 0.5), out, { lit: 1, levels: [1.15, 1.3], relief: true, behind: MALL })
  }

  function windows(wall, s0, s1, y0, y1, count, width, out, { lit, levels = [0.35, 0.8], relief = false, behind = 'office' }) {
    if (y1 - y0 < 0.5) return
    const step = (s1 - s0) / count
    roomLights(count, { random, lit, levels, run: 2, behind }).forEach(({ seed, level }, k) => {
      const m = s0 + (k + 0.5) * step
      const box = [m - width / 2, m + width / 2, y0, y1]
      framed(ctx, wall, box, { seed, level, out, far: far || !relief })
      if (!far && !relief) face(ctx.metal, wall, box[0] - 0.08, box[1] + 0.08, y0 - 0.08, y1 + 0.08, FRAME, out + 0.015)
    })
  }

  /** The wall to Aleksandri street ends at the glass corner. */
  function aleksandri(wall) {
    const [from, to] = [wall.length - CORNER - STAIRS, wall.length - CORNER]
    houses(wall, row(from), 'plain')
    const { colour, surface } = FINISH.brick
    const gap = { from, to, top: 3 }
    shell(ctx, wall, from, to, { ...FINISH.brick, top: 16.6, out: 0, low: low - 0.5, far, gap })
    openFront(ctx, wall, [from, to, low - 0.5, gap.top], (a, b, y0, y1) => {
      ctx.plaster.surface = surfaceValue(surface, 0.4)
      face(ctx.plaster, wall, a, b, y0, y1, colour)
      ctx.plaster.surface = 0
    }, { ...room, colour })
    for (const y of TOPS) windows(wall, from, to, y - 2, y, 2, 1, 0, { lit: 0.3 })
    // The house above the glass corner.
    house(wall, to, wall.length, { ...FINISH.pale, top: 16.8, out: 0, count: 0, low: 7.4, foot: 'plain' })
  }

  /** The dark part between the two groups of houses stands 2 m further back. */
  function middle(wall) {
    const L = wall.length
    const { from, top } = RIIA_DOOR
    wallPart(wall, 0, from, low - 0.5, ROOF, FINISH.dark)
    wallPart(wall, from, L, top, ROOF, FINISH.dark)
    openFront(ctx, wall, [from, L, low - 0.5, top], (a, b, y0, y1) => wallPart(wall, a, b, y0, y1, FINISH.dark), { ...room, colour: FINISH.dark.colour })
    ctx.metal.box(wall, 0, L, ROOF, ROOF + 0.12, -0.5, 0.05, FRAME)
    // Windows of two widths, as in a photo of 2020.
    for (const [f, y] of TOPS.entries()) {
      const widths = Array.from({ length: 10 }, (_, k) => ((k + f) % 3 === 1 ? 0.7 : 2))
      let s = 0.8
      for (const w of widths) {
        windows(wall, s, s + w, y - 1.7, y, 1, w, 0, { lit: 0.35, relief: true })
        s += w + 1.05
      }
    }
    windows(wall, 0.3, from - 0.1, -2.6, 0.4, 8, 2.8, 0, { lit: 1, levels: [1.15, 1.3], behind: MALL })
    windows(wall, 0.3, L - 0.3, 1.1, 4.1, 9, 2.8, 0, { lit: 0.85, levels: [0.7, 1], behind: MALL })
  }

  function roofs() {
    flat(ctx.snow, ring, ROOF - 0.45, SNOW)
    // Two glass roofs over the inner streets, from the 3D building model.
    const ridge = [[367.4, 330.1], [348.2, 347]]
    for (const eaves of [[[373, 336.5], [353.8, 353.5]], [[361.6, 323.6], [342.5, 340.5]]]) {
      const across = [eaves[0][0] - ridge[0][0], eaves[0][1] - ridge[0][1]]
      const l = Math.hypot(...across)
      const slope = [(across[0] / l) * 0.2, 0.98, (across[1] / l) * 0.2]
      ctx.metal.poly([[...ridge[0], 18.6], [...ridge[1], 18.6], [...eaves[1], 16.8], [...eaves[0], 16.8]].map(([x, z, y]) => [x, y, z]), slope, GLASS_ROOF)
      ctx.metal.poly([[...eaves[0], ROOF - 0.5], [...eaves[1], ROOF - 0.5], [...eaves[1], 16.8], [...eaves[0], 16.8]].map(([x, z, y]) => [x, y, z]), [across[0] / l, 0, across[1] / l], FRAME)
    }
    for (const [k, sign] of [[0, 1], [1, -1]]) {
      const [a, b] = [[[373, 336.5], [353.8, 353.5]][k], [[361.6, 323.6], [342.5, 340.5]][k]]
      const p = ([x, z], y) => [x, y, z]
      ctx.metal.poly([p(a, ROOF - 0.5), p(b, ROOF - 0.5), p(b, 16.8), p(ridge[k], 18.6), p(a, 16.8)], [0.75 * sign, 0, -0.66 * sign], GLASS_ROOF)
    }
  }

  /** Canopy along Riia street. `s` counts from the corner with Turu street, as in the photo. */
  function canopy(first) {
    const L = first.length
    const wall = { ...first, r: first.r.map((v) => -v), at: (s, y, d = 0) => first.at(L - s, y, d) }
    const { reach, top, low: under, wall: inner, from, to } = CANOPY
    const quad = (points, n, colour, builder = ctx.plaster) => builder.poly(points.map((p) => wall.at(...p)), n, colour)
    const [n, r] = [[wall.n[0], 0, wall.n[1]], [wall.r[0], 0, wall.r[1]]]
    const [up, down] = [[0, 1, 0], [0, -1, 0]]
    // The houses beyond the dark part stand in the way of the canopy, so it is narrow there.
    const back = (s) => (s < 60.3 ? 0 : 12.9)
    for (const [a, b, h] of [[WEDGE.from, from, WEDGE.top], [from, 32.4, top], [32.4, 60.3, top], [60.3, to, top]]) {
      const k = back(a + 0.1) - (a === 32.4 ? 2 : 0)
      const y = under - ((under - inner) * (reach - k)) / reach
      quad([[a, under, reach], [b, under, reach], [b, h, reach], [a, h, reach]], n, BLACK)
      quad([[a, under, reach], [b, under, reach], [b, y, k], [a, y, k]], down, SOFFIT)
      quad([[a, h, reach], [b, h, reach], [b, h, k], [a, h, k]], up, SNOW, ctx.snow)
      if (k > 0) quad([[a, y, k], [b, y, k], [b, h, k], [a, h, k]], n.map((v) => -v), BLACK)
      if (!far) for (let s = a + 1; s < b; s += 1.6) quad([[s, under, reach + 0.01], [s + 0.03, under, reach + 0.01], [s + 0.03, h, reach + 0.01], [s, h, reach + 0.01]], n, STEEL)
    }
    const end = (s, y0, y1, sign, k = 0) => quad([[s, y0, k], [s, y0, reach], [s, y1, reach], [s, y1, k]], r.map((v) => v * sign), BLACK)
    end(WEDGE.from, inner - 0.05, WEDGE.top, -1)
    end(from, top, WEDGE.top, 1)
    end(to, inner, top, 1, 12.9)
    quad([[WEDGE.from, inner - 0.05, 0], [0, inner - 0.05, 0], [0, WEDGE.top, 0], [WEDGE.from, WEDGE.top, 0]], n.map((v) => -v), BLACK)

    posts()
    openings()
    lightStrips()
    screen()
    ctx.metal.box(recessed(wall, -10.2), 40.4, 47.2, low, under - 0.2, 0, 0.5, MIRROR, { back: true })
    ctx.colliders.push({ ring: [[40.4, 10.2], [47.2, 10.2], [47.2, 10.7], [40.4, 10.7]].map(([s, d]) => [wall.at(s, 0, d)[0], wall.at(s, 0, d)[2]]) })

    lettering(ctx.glow, wall, 'kvartal', { s: -5.4, y: 5.42, height: 1, width: 5.9, weight: 0.1, d: reach + 0.03, depth: 0.1, colour: LIME, font: WIDE, sides: !far })
    lettering(ctx.glow, wall, 'H&M', { s: 7.3, y: 6, height: 2.1, width: 3.9, weight: 0.15, lean: 0.2, d: reach - 0.7, depth: 0.25, colour: RED, sides: !far, back: true })
    lettering(ctx.glow, wall, 'MAKSIMARKET', { s: 22.7, y: 6.2, height: 1, width: 9.1, weight: 0.15, d: reach - 0.7, depth: 0.2, colour: WHITE, sides: !far, back: true })
    for (const s of [6, 8.6, 18.6, 21.5, 24.4, 27]) ctx.metal.box(wall, s - 0.04, s + 0.04, top, 6.3, reach - 0.75, reach - 0.68, STEEL, { back: true })
    // Small boards hang from the edge. Only the toy shop has the same name in the photo and in the shop list of 2026.
    for (const s of [3.5, 9.6, 17.5, 26, 34, 41.5, 52, 58, 64, 70, 76]) {
      ctx.metal.box(wall, s - 0.85, s + 0.85, 4.3, 4.85, reach - 0.5, reach - 0.35, BLACK, { back: true })
      if (s === 41.5) lettering(ctx.glow, wall, 'JUKU', { s, y: 4.42, height: 0.3, width: 1.2, weight: 0.2, d: reach - 0.35, depth: 0.03, colour: WHITE, sides: false })
    }
    // Yellow cloths hung here in the older photo. In 2026 the same holders on Turu street carry curtains of light.
    for (const [s, y0, y1, d] of [[13.3, 8.2, 12.6, 0.4], [19.5, 8, 12.3, 0.4], [27.5, 8, 12.3, 0.4], [62.6, 9.4, 13, 13.3], [68, 6.9, 13.9, 13.3], [75, 6.6, 13.5, 13.3]]) lightCurtain(ctx, wall, s, y0, y1, d, random, far)
    // Thin rail along the edge of the roof.
    for (const [a, b, d] of [[0, 32.4, 1.1], [60.3, 91.6, 14.1]]) {
      ctx.metal.box(wall, a, b, 16, 16.06, d - 0.03, d + 0.03, MIRROR, { back: true })
      if (!far) for (let s = a + 0.5; s < b; s += 3) ctx.metal.box(wall, s, s + 0.04, 16, 16.04, d - 1.1, d, MIRROR)
    }

    function posts() {
      const front = [0, 8, 16, 25, 32.5, 41, 49.5, 55.5, 63, 70.5, 77.5].map((s) => [s, reach - 0.5])
      const second = [2.8, 10.2, 17.5, 26, 36.9, 43.7, 51].map((s) => [s, 6.5])
      for (const [s, d, head = under] of [...front, ...second, [-4.6, 12.6, 0.2], [-6.4, 9, 0.2]]) {
        const [x, , z] = wall.at(s, 0, d)
        ctx.metal.box(wall, s - 0.14, s + 0.14, ground(x, z) - 0.3, head, d - 0.14, d + 0.14, STEEL, { back: true })
        ctx.colliders.push({ x, z, r: 0.2 })
      }
      for (let s = -5; s < 80; s += 7.5) {
        const [x, , z] = wall.at(s, 0, s < 58 ? 9 : 14.2)
        ctx.field.add(x, ground(x, z) + 3.6, z, '#f8f4ee', 24, 15)
      }
      // Light from the canopy roof on the houses above it.
      for (const [a, b, d] of [[3, 31, 3.5], [64, 90, 16.5]]) for (let s = a; s <= b; s += 9) ctx.field.add(...wall.at(s, 8.6, d), '#fff0de', 24, 14)
    }

    function lightStrips() {
      for (let s = -6; s < to - 1; s += 0.62) {
        const deep = s < 59
        const d = deep ? 1.5 + random() * 12 : 13.2 + random()
        const y = under - ((under - inner) * (reach - d)) / reach - 0.04
        const [along, across] = deep && random() < 0.35 ? [0.06, 0.9] : [0.7 + random() * 0.6, 0.06]
        quad([[s - along, y, d - across], [s + along, y, d - across], [s + along, y, d + across], [s - along, y, d + across]], down, STRIP, ctx.glow)
      }
    }

    /** Dark openings between the panels under the canopy. */
    function openings() {
      for (let s = 3; s < 56; s += 3.1) {
        const d = 2 + random() * 8
        const y = (e) => under - ((under - inner) * (reach - e)) / reach - 0.02
        quad([[s, y(d), d], [s + 2, y(d), d], [s + 2, y(d + 2.6), d + 2.6], [s, y(d + 2.6), d + 2.6]], down, BLACK)
      }
    }

    /** Curved screen below the rounded end of the canopy. It shows soft colours and no advert. */
    function screen() {
      const [cs, cd, radius, parts] = [-3.4, 9.4, 4.4, far ? 14 : 28]
      const rows = far ? 4 : 12
      const tall = 3.85 / rows
      const at = (k, y, e = 0) => {
        const a = ((62 + (112 * k) / parts) * Math.PI) / 180
        return wall.at(cs + Math.cos(a) * (radius + e), y, cd + Math.sin(a) * (radius + e))
      }
      for (let k = 0; k < parts; k++) {
        const a = ((62 + (112 * (k + 0.5)) / parts) * Math.PI) / 180
        const out = [0, 1, 2].map((i) => r[i] * Math.cos(a) + n[i] * Math.sin(a))
        ctx.plaster.poly([at(k, 3.9), at(k + 1, 3.9), at(k + 1, under), at(k, under)], out, BLACK)
        ctx.plaster.poly([at(k, 0.05, -0.3), at(k + 1, 0.05, -0.3), at(k + 1, under, -0.3), at(k, under, -0.3)], out.map((v) => -v), BLACK)
        ctx.plaster.poly([at(k, 0.05), at(k + 1, 0.05), at(k + 1, 0.05, -0.3), at(k, 0.05, -0.3)], down, BLACK)
        for (let j = 0; j < rows; j++) {
          // Slow waves of violet and rose.
          const [u, v] = [k / parts, j / rows]
          const wave = 0.5 + 0.5 * Math.sin(u * 7 + 2.2 * Math.sin(v * 3 + u * 2))
          ctx.glow.poly([at(k, 0.05 + j * tall), at(k + 1, 0.05 + j * tall), at(k + 1, 0.05 + (j + 1) * tall), at(k, 0.05 + (j + 1) * tall)], out, [0.35 + 0.5 * wave, 0.18 + 0.42 * wave ** 2, 0.62 + 0.15 * wave])
        }
      }
      for (const k of [0, parts]) ctx.plaster.poly([at(k, 0.05), at(k, 0.05, -0.3), at(k, under, -0.3), at(k, under)], r.map((v) => (k ? -v : v)), BLACK)
    }
  }

  /** Houses of the same kind for the sides without a photo. */
  function row(length) {
    const kinds = ['pale', 'copper', 'brick', 'pale', 'dark', 'brick']
    const count = Math.max(1, Math.round(length / 5.2))
    const shift = Math.floor(random() * kinds.length)
    return Array.from({ length: count }, (_, k) => {
      const wide = random() < 0.4
      return [((k + 1) * length) / count, kinds[(k + shift) % kinds.length], 16.4 + random() * 0.8, (k % 2) * 0.3, wide ? 1 : 2, wide ? 2 : 1]
    })
  }
}

/** The lists count from the corner with Turu street, and the walls of the map count towards it. */
function mirrored(list) {
  const total = list.at(-1)[0]
  return list.map(([, ...rest], i) => [total - (list[i - 1]?.[0] ?? 0), ...rest]).reverse()
}
