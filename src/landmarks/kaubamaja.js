import { MALL } from '../city/facade/shopKinds.js'
import { kindAt, shopsIn } from '../city/facade/shopsIn.js'
import { rgb } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { addOpening, measuredOpenings } from '../rooms/front.js'
import { hollowed } from '../rooms/hollow.js'
import { roomsOf } from '../rooms/list.js'
import { wallOf } from '../city/facade.js'
import { rng } from '../random.js'
import { columnAt, curtain, face, flat, joined, pane, roomLights } from './parts/building.js'
import { lettering } from './parts/lettering.js'
import { disc, inset, paving, poster, recessed } from './parts/shapes.js'
import { PORCH, drawPorch, porchFloors } from './kaubamaja/porch.js'

// Department store under a deep flat roof on tall thin columns. Heights are scene heights, because the
// ground falls by 4 m along Riia street and the roof is level. Sizes come from an evening photo of the
// corner of Riia and Küüni streets. The sides to Vabaduse avenue and to the town are from older photos.
export const ids = [30235841]
const [ROOF, SOFFIT, GROUND] = [17.35, 15, 2.5]
const SPACING = 8.2
/** Depth of the open space below the roof on the sides to the town, Vabaduse avenue, Riia and Küüni. */
const DEPTHS = [5, 4.5, 6, 6.2]

const STONE = rgb('#cfd0cf')
const TILE = rgb('#d5d2d0')
const JOINT = rgb('#8d8c90')
const WHITE = rgb('#dcdcda')
const WOOD = rgb('#dd9644')
const GROOVE = rgb('#4b2a17')
const SLATS = rgb('#8b8983')
const METAL = rgb('#8b93a0')
const RIB = rgb('#5c6470')
const DARK = rgb('#23292d')
const BROWN = rgb('#4a2a20')
const ORANGE = rgb('#dd6a24')
const PAVING = rgb('#b4b1ad')
const HALO = [1.35, 1.12, 0.75]
const RIM = [1.7, 1.05, 0.32]
const LAMP = [4, 3.8, 3.4]
const STAR = [3, 1.7, 0.6]

// Storeys and boxes on the roof, from the 3D building model.
const UPPER = [
  [22.8, [[278.3, 294.8], [267.2, 282.2], [275.1, 274.5], [311.3, 242.7], [322.7, 255.7]]],
  [23.3, [[239.1, 250.4], [274, 219.6], [278.8, 218.5], [285.5, 226.2], [250.5, 263.8]]],
  [18.9, [[231, 241.1], [243.8, 229.7], [252, 239], [239.1, 250.4]]],
  [18.9, [[258.1, 290.1], [267.2, 282.2], [278.3, 294.8], [269.6, 303]]],
]

// Circles on the roof edge near a corner: distance from the corner, radius, inner radius, at the top edge or not.
const CIRCLES = [
  [2.5, 1.2, 0.85, false], [1.03, 1.05, 0.4, false], [5, 1.15, 0.4, false], [7.55, 0.85, 0, false], [12.5, 0.8, 0, false], [17.5, 0.45, 0, false],
  [2.6, 0.95, 0, true], [5, 1.12, 0, true], [7.55, 0.35, 0, true], [10, 1.2, 0.85, true], [15, 0.75, 0, true],
]

/** The roof is a rectangle. The map has more corners on its long sides. */
const roofOf = ({ ring }) => [ring[0], ring[3], ring[4], ring[7]]

/** People walk up the steps to the doors at Uueturu street. */
export const floors = (site) => porchFloors(roofOf(site), site.ground)

export function build(ctx, site) {
  const { far, ground, terrain } = site
  const random = rng(ids[0])
  const roof = roofOf(site)
  const core = inset(roof, DEPTHS)
  const low = Math.min(...roof.map(([x, z]) => ground(x, z))) - 1.5
  const sides = roof.map((_, i) => wallOf(roof, i))
  const walls = sides.map((side, i) => recessed(side, DEPTHS[i]))
  /** Ends of the wall behind the roof edge. */
  const ends = sides.map((side, i) => [DEPTHS.at(i - 1), side.length - DEPTHS[(i + 1) % 4]])
  const known = shopsIn(site.ring)
  const rooms = roomsOf(ids[0])
  ctx.colliders.push({ ring: core, hollow: hollowed([core], rooms) })

  sides.forEach((side, i) => {
    roofEdge(side)
    columns(side, i)
    // The ground bends sharply at Uueturu street, so the pavement needs small pieces there, or snow shows through it.
    const pave = (s0, s1, step) => paving(ctx.plaster, side, { s0, s1, d0: -DEPTHS[i], d1: 0, ground: terrain.surface, cut: (piece) => terrain.cuttings.cut(piece), lift: far ? 0.12 : 0.07, step: far ? 9 : step, colour: PAVING })
    if (i) return pave(0, side.length, 1.4)
    pave(0, PORCH[0], 0.7)
    pave(PORCH[1], side.length, 1.4)
  })
  drawPorch(ctx, sides[0], site)
  roofTop()
  townSide(walls[0], ends[0])
  vabaduseSide(walls[1], ends[1])
  riiaSide(walls[2], ends[2], sides[2])
  kyyniSide(walls[3], ends[3], sides[3])

  function roofEdge(side) {
    const L = side.length
    const n = [side.n[0], 0, side.n[1]]
    face(ctx.plaster, side, 0, L, SOFFIT, ROOF, TILE)
    if (!far) {
      for (let s = 1; s < L; s += 1.1) face(ctx.plaster, side, s, s + 0.03, SOFFIT, ROOF, JOINT, 0.01)
      for (let y = SOFFIT + 0.47; y < ROOF - 0.1; y += 0.47) face(ctx.plaster, side, 0, L, y, y + 0.03, JOINT, 0.01)
    }
    for (const mirror of [false, true]) for (const [k, [at, r, inner, top]] of CIRCLES.entries()) {
      const s = mirror ? L - at : at
      // Each circle lies a little in front of the one before, because some of them overlap.
      const d = 0.03 + (k % 6) * 0.05
      const shape = { s, y: top ? ROOF : SOFFIT, ...arcInside(s, r, L, top) }
      disc(ctx.glow, side, { ...shape, r: r + 0.1, inner: r - 0.02, d, colour: RIM, parts: far ? 6 : 28 })
      disc(ctx.plaster, side, { ...shape, r, inner, d: d + 0.02, colour: BROWN, parts: far ? 6 : 28 })
      if (inner && !far) disc(ctx.glow, side, { ...shape, r: inner, inner: inner - 0.1, d: d + 0.02, colour: RIM })
    }
    for (let k = 0; k < 2; k++) for (let s = 1.6 + k * 1.4; s < L - 1; s += far ? 5.6 : 2.8) {
      const d = -1.6 - k * 2.2
      ctx.glow.poly([[-0.13, -0.13], [0.13, -0.13], [0.13, 0.13], [-0.13, 0.13]].map(([u, v]) => side.at(s + u, SOFFIT - 0.02, d + v)), [0, -1, 0], LAMP)
    }
    ctx.snow.poly([side.at(0, ROOF, 0), side.at(L, ROOF, 0), side.at(L - 0.5, ROOF, -0.5), side.at(0.5, ROOF, -0.5)], [0, 1, 0], SNOW)
    ctx.plaster.poly([side.at(0.5, ROOF, -0.5), side.at(L - 0.5, ROOF, -0.5), side.at(L - 0.5, ROOF - 0.5, -0.5), side.at(0.5, ROOF - 0.5, -0.5)], [-n[0], 0, -n[2]], TILE)
  }

  function columns(side, i) {
    const L = side.length
    const count = Math.floor((L - SPACING * 0.8) / SPACING) + 1
    const first = (L - (count - 1) * SPACING) / 2
    for (let k = 0; k < count; k++) {
      const s = first + k * SPACING
      const [x, , z] = side.at(s, 0, -0.75)
      columnAt(ctx.plaster, [x, ground(x, z) - 0.3, z], SOFFIT, 0.36, WHITE, far ? 5 : 14)
      ctx.colliders.push({ x, z, r: 0.42 })
      if (i === 3) starChain(side, s, ground(x, z), k)
      // The lamps in the roof light the walls. The shops light the pavement.
      if (k % 2 === 0) ctx.field.add(...side.at(s, 10, -1.6), '#f6f2ff', i === 0 ? 20 : 32, 17)
      if (k % 2) ctx.field.add(...side.at(s, ground(x, z) + 2.4, -2.5), '#ffe2bd', 15, 13)
    }
  }

  /** Christmas lights on a column: two strings down its street side, with a star at their end. */
  function starChain(side, s, floor, k) {
    const end = floor + 4.6 - (k % 3) * 0.7
    for (const [ds, step] of [[-0.12, 0.17], [0.12, 0.23]]) ctx.bulbs.line([side.at(s + ds, SOFFIT - 0.2, -0.36), side.at(s + ds, end, -0.36)], step, STAR, 0.04)
    for (let a = 0; a < 8; a++) {
      const [ds, dy] = [Math.cos((a / 4) * Math.PI), Math.sin((a / 4) * Math.PI)].map((v) => v * (a % 2 ? 0.28 : 0.45))
      ctx.bulbs.line([side.at(s, end, -0.33), side.at(s + ds, end + dy, -0.33)], 0.1, STAR, 0.04)
    }
  }

  function roofTop() {
    ctx.plaster.poly(roof.map(([x, z]) => [x, SOFFIT, z]), [0, -1, 0], WHITE)
    flat(ctx.snow, roof, ROOF - 0.5, SNOW)
    for (const [top, ring] of UPPER) {
      ring.forEach((_, i) => {
        const wall = wallOf(ring, i)
        face(ctx.metal, wall, 0, wall.length, ROOF - 0.6, top, METAL)
        if (!far) for (let y = ROOF; y < top; y += 0.45) face(ctx.metal, wall, 0, wall.length, y, y + 0.06, RIB, 0.02)
        for (let s = 0; s < wall.length && !far; s += 6) ctx.metal.box(wall, s, s + 0.15, ROOF - 0.5, top, 0, 0.08, RIB)
      })
      flat(ctx.snow, ring, top, SNOW)
    }
  }

  /** Stone from the ground to the roof, with one window band that shares its lit rooms. */
  function stone(wall, s0, s1, bands = []) {
    let y = low
    for (const { from, to } of bands) {
      face(ctx.plaster, wall, s0, s1, y, from, STONE)
      y = to
    }
    face(ctx.plaster, wall, s0, s1, y, SOFFIT, STONE)
    for (const { from, to, lit = 0.7 } of bands) {
      if (from < GROUND) shopFronts(wall, s0, s1, (a, b, behind) => ribbon(wall, a, b, from, to, { lit, levels: [1.1, 1.25], behind }))
      else ribbon(wall, s0, s1, from, to, { lit })
    }
    if (far) return
    for (let h = 0.9; h < SOFFIT; h += 1.45) if (!bands.some((b) => h > b.from - 0.1 && h < b.to + 0.1)) face(ctx.plaster, wall, s0, s1, h, h + 0.025, JOINT, 0.012)
  }

  /** Cuts a row of windows into parts of about 8 m. Each shows the nearest shop of the map, or a usual one where none is near. */
  function shopFronts(wall, s0, s1, draw) {
    const count = Math.max(1, Math.round((s1 - s0) / 8))
    for (let k = 0; k < count; k++) {
      const [a, b] = [k, k + 1].map((i) => s0 + ((s1 - s0) * i) / count)
      const [x, , z] = wall.at((a + b) / 2, 0)
      const near = known.filter(([p, q]) => Math.hypot(p - x, q - z) < 12)
      draw(a, b, near.length ? [kindAt(near, x, z)] : MALL)
    }
  }

  function ribbon(wall, s0, s1, y0, y1, { lit, levels = [0.55, 1], behind = 'office' }) {
    const count = Math.max(1, Math.round((s1 - s0) / 1.35))
    const w = (s1 - s0) / count
    for (const [{ seed, level }, from, to] of joined(roomLights(count, { random, lit, levels, run: 6, behind }))) pane(ctx, wall, s0 + from * w, s0 + to * w, y0, y1, seed, level, -0.12)
    for (let k = 0; k < count && !far; k++) ctx.metal.box(wall, s0 + k * w - 0.03, s0 + k * w + 0.03, y0, y1, -0.12, -0.01, DARK)
    ctx.metal.box(wall, s0, s1, y0 - 0.07, y0, -0.12, 0.06, DARK)
    ctx.metal.box(wall, s0, s1, y1, y1 + 0.07, -0.12, 0.06, DARK)
  }

  /** Panels with thin dark joints. */
  function panels(wall, s0, s1, y0, y1, colour, joint) {
    face(ctx.plaster, wall, s0, s1, y0, y1, colour)
    if (!far) for (let y = y0 + 0.42; y < y1; y += 0.42) face(ctx.plaster, wall, s0, s1, y, y + 0.035, joint, 0.012)
  }

  /** `kind` is the shop behind the glass, where the plan of the house tells it. */
  function shops(wall, s0, s1, y0, y1, kind) {
    face(ctx.metal, wall, s0, s1, low, y0, DARK)
    const glass = (a, b, behind) => curtain(ctx, wall, { s0: a, s1: b, y0, y1, floors: 1, spandrel: 0, bay: 2.6, random, lit: 1, levels: [1.1, 1.25], run: 4, colour: DARK, far, behind })
    if (kind) glass(s0, s1, [kind])
    else shopFronts(wall, s0, s1, glass)
  }

  /** The tall glass strip with the lit stairs behind it. */
  function stairGlass(wall, s0, s1, y0) {
    curtain(ctx, wall, { s0, s1, y0, y1: SOFFIT, floors: 6, spandrel: 0, bay: 1.3, random, lit: 0.85, levels: [0.3, 0.5], run: 8, colour: JOINT, far, behind: ['empty'] })
  }

  function riiaSide(wall, [s0, s1], side) {
    const L = wall.length
    // The photo counts from the corner with Küüni street, which is the far end of this wall.
    const from = (a, b) => [L - b, L - a]
    const band = { from: 10.55, to: 12.35 }
    stone(wall, ...from(L - s1, 11.9), [{ from: -0.25, to: 2.4, lit: 1 }])
    stone(wall, ...from(11.9, 25), [{ from: 0.55, to: 2.45, lit: 1 }, band])
    stone(wall, ...from(25, 52.5), [{ from: -1.9, to: 1.6, lit: 1 }, band])
    stone(wall, ...from(52.5, 77.5), [{ from: -2.2, to: 1.6, lit: 1 }])
    stone(wall, ...from(77.5, 96.5), [band])
    stone(wall, s0, L - 96.5)
    // Pale metal roof over the lower entrances.
    ctx.plaster.box(wall, ...from(29.5, 78), 1.65, 2.65, 0, 2.6, WHITE)
    ctx.snow.box(wall, ...from(29.6, 77.9), 2.65, 2.75, 0, 2.5, SNOW)
    for (let s = 32; s < 78; s += 8) ctx.field.add(...wall.at(L - s, 0.6, 3), '#ffe2bd', 10, 10)
    emblem(wall, L - 65, 9)
    lettering(ctx.glow, side, 'tartu kaubamaja', { s: L - 51.2, y: 15.5, height: 1.85, width: 19.3, weight: 0.32, d: 0.03, depth: 0.02, colour: HALO, sides: false })
    lettering(ctx.plaster, side, 'tartu kaubamaja', { s: L - 51.2, y: 15.5, height: 1.85, width: 19.3, weight: 0.14, d: 0.1, depth: 0.18, colour: BROWN, sides: !far })
    poster(ctx, side, { s0: L - 20.2, s1: L - 13.4, y0: 5.3, y1: 13.3, d: -0.9, picture: 'tree', back: true })
    poster(ctx, side, { s0: L - 96.4, s1: L - 89.4, y0: 4.4, y1: 12.5, d: -0.9, picture: 'ball', back: true })
    terrace(side)
  }

  /** Dark ring with a K. The roof and the lower entrance cut off its top and its foot. */
  function emblem(wall, s, y) {
    const [r, inner, d] = [10.9, 9.2, 0.03]
    for (const [a, b] of [[-37, 32], [148, 217]]) disc(ctx.metal, wall, { s, y, r, inner, from: a, to: b, d, colour: RIB, parts: far ? 30 : 60 })
    // The K stands left of the middle for a person who looks at the wall.
    const at = (u, v) => wall.at(s - u, v, d)
    const n = [wall.n[0], 0, wall.n[1]]
    ctx.metal.poly([at(-4.3, 2.75), at(-2.6, 2.75), at(-2.6, 14.9), at(-4.3, 14.9)], n, RIB)
    ctx.metal.poly([at(-2.3, 8.2), at(-1.2, 7.4), at(6.2, 14.9), at(4.2, 14.9)], n, RIB)
    ctx.metal.poly([at(-1.1, 9.4), at(0.1, 10.5), at(5.8, 2.75), at(3.9, 2.75)], n, RIB)
  }

  /** Steps at the corner, and a low orange wall between the raised pavement and the street. */
  function terrace(side) {
    const L = side.length
    const at = (s, d) => ground(...[0, 2].map((k) => side.at(L - s, 0, d)[k]))
    const parts = 8
    for (let k = 0; k < parts; k++) {
      const [a, b] = [10 + (k * 29) / parts, 10 + ((k + 1) * 29) / parts]
      const foot = Math.min(at(a, 1), at(b, 1)) - 0.4
      const top = Math.max(-0.5 - Math.max(0, a - 22) * 0.06, foot + 0.9)
      ctx.plaster.box(side, L - b, L - a, foot, top, 0.35, 0.65, ORANGE, { back: true })
      ctx.snow.box(side, L - b, L - a, top, top + 0.05, 0.33, 0.67, SNOW)
    }
    const ends = [10, 39].map((s) => side.at(L - s, 0, 0.5))
    ctx.colliders.push({ from: [ends[0][0], ends[0][2]], to: [ends[1][0], ends[1][2]], r: 0.2 })
    if (far) return
    const next = sides[3]
    for (let k = 0; k < 4; k++) {
      const [d, y] = [0.2 + k * 0.7, -0.28 - k * 0.12]
      ctx.plaster.box(side, L - 10, L + d + 0.7, y - 0.5, y, d, d + 0.7, PAVING, { topColour: PAVING })
      ctx.plaster.box(next, -d - 0.7, 9, y - 0.5, y, d, d + 0.7, PAVING, { topColour: PAVING })
    }
  }

  function kyyniSide(wall, [s0, s1], side) {
    // From the right: Wok Stop, the hall, Springfield, Telia and Gustav.
    shops(wall, s0, 21, -0.3, 2, 'fast')
    shops(wall, 21, 22.4, -0.3, 2.4, 'fast')
    panels(wall, s0, 21, 2, SOFFIT, WOOD, GROOVE)
    if (!far) {
      // Narrow grey windows between the boards.
      for (const [a, b, y] of [[8, 10.2, 11.6], [11.5, 17, 9.4], [13, 21, 6.8]]) face(ctx.metal, wall, a, b, y, y + 0.45, METAL, 0.02)
      for (const [s, a, b] of [[8, 11.6, 15], [10.2, 11.6, 15], [17, 7.2, 9.4], [13, 2.6, 6.8]]) face(ctx.metal, wall, s, s + 0.05, a, b, DARK, 0.02)
    }
    entrance(3, 22.4, 32.2, 2.4, { s: 27.4, y: 2.62 })
    stairGlass(wall, 21, 26.2, 2.4)
    const band = [10.9, 13.1]
    shops(wall, 32.2, 49.7, -0.3, 2.4, 'clothes')
    shops(wall, 49.7, s1 - 14, -0.3, 2.4, 'phones')
    panels(wall, 26.2, 35.7, 2.4, band[0], WOOD, GROOVE)
    panels(wall, 26.2, 35.7, band[1], SOFFIT, WOOD, GROOVE)
    for (const [y0, y1] of [[2.4, band[0]], [band[1], SOFFIT]]) face(ctx.plaster, wall, 35.7, s1 - 14, y0, y1, STONE)
    ribbon(wall, 26.2, s1 - 14, ...band, { lit: 0.35 })
    // The corner to the town had dark slats in older photos.
    shops(wall, s1 - 14, s1, -0.4, 2.4, 'cafe')
    panels(wall, s1 - 14, s1, 2.4, SOFFIT, SLATS, JOINT)
    lettering(ctx.glow, side, 'tartu kaubamaja', { s: 38.2, y: 15.5, height: 1.85, width: 19.3, weight: 0.32, d: 0.03, depth: 0.02, colour: HALO, sides: false })
    lettering(ctx.plaster, side, 'tartu kaubamaja', { s: 38.2, y: 15.5, height: 1.85, width: 19.3, weight: 0.14, d: 0.1, depth: 0.18, colour: BROWN, sides: !far })
    poster(ctx, side, { s0: 42, s1: 48.4, y0: 2.6, y1: 11.6, d: -0.9, picture: 'ball', back: true })
    // Small lit name above each entrance.
    lettering(ctx.glow, wall, 'tartu kaubamaja', { s: 12.5, y: 2.12, height: 0.5, width: 5, weight: 0.16, d: 0.05, depth: 0.08, colour: [2.2, 2, 2.6], sides: false })
  }

  /** The glass doors to the hall in the wall number `i`, between dark posts. rooms/kaubamaja.js has their places. */
  function entrance(i, s0, s1, top, name) {
    const wall = walls[i]
    const list = rooms.flatMap((room) => measuredOpenings(room, core, ground)).filter(({ ends }) => ends[0].i === i).map((o) => {
      const [a, b] = o.ends[0].corners.map(([x, z]) => (x - wall.at(0, 0)[0]) * wall.r[0] + (z - wall.at(0, 0)[2]) * wall.r[1]).sort((p, q) => p - q)
      return { ...o, a, b }
    }).sort((p, q) => p.a - q.a)
    let s = s0
    for (const o of list) {
      face(ctx.metal, wall, s, o.a, low, top, DARK)
      face(ctx.metal, wall, o.a, o.b, o.top, top, DARK)
      addOpening(ctx, o, { ground, colour: DARK, near: !far })
      s = o.b
    }
    face(ctx.metal, wall, s, s1, low, top, DARK)
    if (!far) lettering(ctx.glow, wall, 'tartu kaubamaja', { ...name, height: 0.42, width: 4.4, weight: 0.16, d: 0.12, depth: 0.05, colour: [1.5, 1.4, 1.7], sides: false })
  }

  function townSide(wall, [s0, s1]) {
    shops(wall, s0, s0 + 14, -0.3, 2.4)
    panels(wall, s0, s0 + 14, 2.4, SOFFIT, SLATS, JOINT)
    entrance(0, s0 + 14, s0 + 20, 3.5, { s: s0 + 17, y: 3.01 })
    stairGlass(wall, s0 + 14, s0 + 20, 3.5)
    stone(wall, s0 + 20, s0 + 52, [{ from: -0.1, to: 2.2, lit: 1 }, { from: 10.9, to: 13.1, lit: 0.4 }])
    stone(wall, s0 + 52, s1)
  }

  function vabaduseSide(wall, [s0, s1]) {
    stone(wall, s0, s0 + 30, [{ from: 10.6, to: 12.4, lit: 0.6 }])
    stone(wall, s0 + 30, s1 - 17)
    // The doors to the floor with the food shops.
    shops(wall, s1 - 17, s1 - 13.4, -3.2, 0.6, 'grocery')
    entrance(1, s1 - 13.4, s1 - 8, 0.6, { s: s1 - 10.7, y: -0.52 })
    stairGlass(wall, s1 - 17, s1 - 8, 0.6)
    stone(wall, s1 - 8, s1)
    poster(ctx, sides[1], { s0: s1 - 34, s1: s1 - 27, y0: 3, y1: 11.5, d: -0.9, picture: 'tree', back: true })
  }
}

/** The part of a circle that lies on the roof edge. At a corner the circle goes on around it. */
function arcInside(s, r, L, top) {
  const [from, to] = top ? [180, 360] : [0, 180]
  const cut = (gap) => (Math.acos(Math.min(1, gap / r)) * 180) / Math.PI
  const [start, end] = [cut(L - s), cut(s)]
  return top ? { from: from + end, to: to - start } : { from: from + start, to: to - end }
}
