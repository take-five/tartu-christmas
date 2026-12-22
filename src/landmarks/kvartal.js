import { rgb } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { wallOf } from '../city/facade.js'
import { SURFACE, surfaceValue } from '../city/wallSurfaces.js'
import { rng } from '../random.js'
import { face, flat, footing, pane, roomLights } from './parts/building.js'
import { WIDE } from './parts/glyphs.js'
import { lettering } from './parts/lettering.js'
import { recessed } from './parts/shapes.js'

// Shopping centre whose front looks like a row of narrow houses above a long black canopy. The front to
// Riia street follows an evening photo. No photo shows the other sides, and they repeat the same houses.
// Heights are scene heights, because the street rises by 3 m along the canopy.
export const ids = [317128512]
const ROOF = 15.4
/** Tops of the windows: three floors above the canopy and two below it. */
const TOPS = [14.3, 11.1, 7.9]
const CANOPY = { reach: 14.5, top: 5.7, low: 5, wall: 4.4, from: 1.2, to: 79 }
const WEDGE = { from: -9.2, top: 6.85 }

const FINISH = {
  pale: { colour: rgb('#d3d5cc'), surface: SURFACE.plaster },
  brick: { colour: rgb('#cf9058'), surface: SURFACE.brick },
  copper: { colour: rgb('#6b4038'), surface: SURFACE.plaster, seams: true },
  dark: { colour: rgb('#2c343b'), surface: SURFACE.plaster },
}
const BLACK = rgb('#1b1e21')
const STEEL = rgb('#3c4348')
const FRAME = rgb('#22272b')
const SOFFIT = rgb('#c9c3b8')
const MIRROR = rgb('#b9bec4')
const GLASS_ROOF = rgb('#6c8496')
const LIME = [0.95, 1, 0.22]
const BANNER = [0.5, 0.46, 0.05]
const WHITE = [1.05, 1.05, 1.02]
const STRIP = [2.4, 2.4, 2.3]
const RED = [1.3, 0.03, 0.02]

// Houses from the corner with Turu street: end, finish, top, distance in front of the wall, windows in one floor, window width.
const FIRST = [
  [3.2, 'pale', 16.4, 0.3, 1, 2.2], [9.1, 'brick', 15.8, 0, 3, 0.95], [12.6, 'copper', 16.1, 0.35, 1, 1.9], [16, 'brick', 16, 0.15, 1, 0.95],
  [18.9, 'copper', 15.5, 0, 1, 1.9], [23.2, 'pale', 15.9, 0.35, 2, 1], [27.1, 'copper', 15.2, 0, 1, 1.8], [32.4, 'pale', 15.7, 0.3, 4, 0.55],
]
const SECOND = [[7, 'copper', 17, 0.3, 1, 1.4], [11, 'pale', 16.3, 0, 3, 0.5], [16.6, 'copper', 16.8, 0.35, 2, 0.8], [22.4, 'brick', 16.3, 0, 2, 1], [26.8, 'dark', 15.9, 0.2, 3, 0.8], [31.3, 'pale', 16.2, 0, 1, 1.8]]
const SIDE = [[1.3, 'pale', 15.7, 0, 0, 0], [4.2, 'copper', 15.9, 0.2, 1, 2], [9.6, 'pale', 16.2, 0, 1, 2.2], [15, 'copper', 17, 0.3, 1, 2.8]]

export function build(ctx, site) {
  const { far, ring, ground } = site
  const random = rng(ids[0])
  const { low } = footing(site)
  const wallFrom = (i) => wallOf(ring, i)
  ctx.colliders.push({ ring })

  // The map ring turns so that the corner with Turu street is the far end of each wall on Riia street.
  houses(wallFrom(11), mirrored(FIRST), 'canopy')
  middle(wallFrom(9))
  houses(wallFrom(8), mirrored(SIDE), 'canopy')
  houses(wallFrom(7), mirrored(SECOND), 'canopy')
  for (const i of [12, 14, 16, 17, 0, 2, 4, 6]) houses(wallFrom(i), row(wallFrom(i).length), [12, 14, 16].includes(i) ? 'shops' : 'plain')
  for (const i of [1, 3, 5, 10, 13, 15]) wallPart(wallFrom(i), 0, wallFrom(i).length, low - 0.5, ROOF - 0.45, FINISH.dark)
  roofs()
  canopy(wallFrom(11))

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

  function house(wall, s0, s1, { colour, surface, seams, top, out, count, width, foot }) {
    ctx.plaster.surface = surfaceValue(surface, 0.4)
    face(ctx.plaster, wall, s0, s1, low - 0.5, top, colour, out)
    for (const [s, sign] of [[s0, -1], [s1, 1]]) ctx.plaster.poly([wall.at(s, low - 0.5, -0.5), wall.at(s, low - 0.5, out), wall.at(s, top, out), wall.at(s, top, -0.5)], [wall.r[0] * sign, 0, wall.r[1] * sign], colour)
    face(ctx.plaster, { ...wall, n: wall.n.map((v) => -v) }, s0, s1, ROOF - 0.5, top, colour, -0.5)
    ctx.plaster.surface = 0
    ctx.metal.box(wall, s0 - 0.03, s1 + 0.03, top, top + 0.09, -0.55, out + 0.06, FRAME)
    ctx.snow.poly([[s0, -0.5], [s1, -0.5], [s1, out], [s0, out]].map(([s, d]) => wall.at(s, top + 0.1, d)), [0, 1, 0], SNOW)
    if (seams && !far) for (let s = s0 + 0.5; s < s1 - 0.1; s += 0.5) ctx.plaster.box(wall, s, s + 0.03, low, top, out, out + 0.035, colour)
    if (count) for (const y of TOPS) windows(wall, s0, s1, y - 2, y, count, width, out, { lit: 0.3, relief: foot === 'canopy' })
    if (foot === 'plain') return count && windows(wall, s0, s1, 2.6, 4.6, count, width, out, { lit: 0.35 })
    // Tall lit windows of the shops, on two floors.
    const wide = Math.max(width, (s1 - s0) * 0.62 / Math.max(1, Math.min(count, 2)))
    const [x, , z] = wall.at((s0 + s1) / 2, 0, 1)
    const floor = ground(x, z)
    windows(wall, s0, s1, floor + 3.9, 3.9, Math.max(1, Math.min(count, 2)), Math.min(wide, s1 - s0 - 0.5), out, { lit: 0.8, levels: [0.7, 1], relief: foot === 'canopy' })
    windows(wall, s0, s1, floor + 0.25, Math.min(floor + 3, 3.5), Math.max(1, Math.min(count, 2)), Math.min(wide, s1 - s0 - 0.5), out, { lit: 1, levels: [1.15, 1.6], relief: foot === 'canopy' })
  }

  function windows(wall, s0, s1, y0, y1, count, width, out, { lit, levels = [0.35, 0.8], relief = false }) {
    if (y1 - y0 < 0.5) return
    const step = (s1 - s0) / count
    roomLights(count, { random, lit, levels, run: 2, drapes: false }).forEach(({ seed, level }, k) => {
      const m = s0 + (k + 0.5) * step
      const [a, b] = [m - width / 2, m + width / 2]
      pane(ctx, wall, a, b, y0, y1, seed, level, out + 0.03)
      if (far) return
      if (!relief) return face(ctx.metal, wall, a - 0.08, b + 0.08, y0 - 0.08, y1 + 0.08, FRAME, out + 0.015)
      for (const [p, q, u, v] of [[a - 0.07, a, y0, y1], [b, b + 0.07, y0, y1], [a - 0.07, b + 0.07, y0 - 0.07, y0], [a - 0.07, b + 0.07, y1, y1 + 0.07]]) ctx.metal.box(wall, p, q, u, v, out, out + 0.1, FRAME)
      if (width > 1.5) ctx.metal.box(wall, m - 0.03, m + 0.03, y0, y1, out, out + 0.08, FRAME)
    })
  }

  /** The dark part between the two groups of houses stands 2 m further back. */
  function middle(wall) {
    const L = wall.length
    wallPart(wall, 0, L, low - 0.5, ROOF, FINISH.dark)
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
    windows(wall, 0.3, L - 0.3, -2.6, 0.4, 9, 2.8, 0, { lit: 1, levels: [1.15, 1.6] })
    windows(wall, 0.3, L - 0.3, 1.1, 4.1, 9, 2.8, 0, { lit: 0.85, levels: [0.7, 1] })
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
    for (const [s, y0, y1, d] of [[13.3, 8.2, 12.6, 0.3], [19.5, 8, 12.3, 0.3], [27.5, 8, 12.3, 0.3], [62.6, 9.4, 13, 13.3], [68, 6.9, 13.9, 13.3], [75, 6.6, 13.5, 13.3]]) banner(s, y0, y1, d)
    // Thin rail along the edge of the roof.
    for (const [a, b, d] of [[0, 32.4, 1.1], [60.3, 91.6, 14.1]]) {
      ctx.metal.box(wall, a, b, 15.1, 15.16, d - 0.03, d + 0.03, MIRROR, { back: true })
      if (!far) for (let s = a + 0.5; s < b; s += 3) ctx.metal.box(wall, s, s + 0.04, 15.1, 15.14, d - 1.1, d, MIRROR)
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

    /** Narrow cloth that stands out from the wall, with lamps above it. */
    function banner(s, y0, y1, d) {
      const side = r
      for (const sign of [-1, 1]) ctx.glow.poly([[s + sign * 0.05, y0, d], [s + sign * 0.05, y0, d + 1.5], [s + sign * 0.05, y1, d + 1.5], [s + sign * 0.05, y1, d]].map((p) => wall.at(...p)), side.map((v) => v * sign), BANNER)
      ctx.metal.box(wall, s - 0.06, s + 0.06, y1, y1 + 0.08, d, d + 1.6, STEEL, { back: true })
      for (const e of [0.2, 0.75, 1.3]) ctx.glow.box(wall, s - 0.3, s + 0.3, y1 + 0.35, y1 + 0.41, d + e, d + e + 0.2, WHITE, { back: true })
    }
  }

  /** Houses of the same kind for the sides without a photo. */
  function row(length) {
    const kinds = ['pale', 'copper', 'brick', 'pale', 'dark', 'brick']
    const count = Math.max(1, Math.round(length / 5.2))
    const shift = Math.floor(random() * kinds.length)
    return Array.from({ length: count }, (_, k) => {
      const wide = random() < 0.4
      return [((k + 1) * length) / count, kinds[(k + shift) % kinds.length], 15.5 + random() * 0.8, (k % 2) * 0.3, wide ? 1 : 2, wide ? 2 : 1]
    })
  }
}

/** The lists count from the corner with Turu street, and the walls of the map count towards it. */
function mirrored(list) {
  const total = list.at(-1)[0]
  return list.map(([, ...rest], i) => [total - (list[i - 1]?.[0] ?? 0), ...rest]).reverse()
}
