import { SNOW } from '../../city/building.js'
import { surfaceValue } from '../../city/wallSurfaces.js'
import { OFFICE } from '../../city/facade/glass.js'
import { shopSeed } from '../../city/facade/shopKinds.js'
import { LIT } from '../../city/fronts/describedWall.js'
import { face, pane } from '../parts/building.js'
import { WIDE } from '../parts/glyphs.js'
import { lettering } from '../parts/lettering.js'
import { disc, recessed } from '../parts/shapes.js'
import { fringe, lightCurtain } from './fairyLights.js'
import { COOP, SHOPS } from './letters.js'
import { openFront } from './entrances.js'
import { BLACK, FINISH, FRAME, MIRROR, NAME, ROOF, STEEL, STRIP, WHITE, framed, shell } from './look.js'

// The front to Turu street, measured in an evening photo of 2026. All places are metres from the corner with Riia street,
// so in the photo they count from right to left.
const LENGTH = 88
const MIDDLE = { from: 30.3, to: 53.9, back: 2 }
const FLOOR = -4.35

/** Light of a window: 0 is dark, 1 is a normal room, and more is a bright office. */
const HOUSES = [
  { from: -0.3, to: 3.4, finish: 'pale', top: 16.9, out: 0.3, windows: [[0.5, 2.8, 13.1, 15.2, 0], [1.4, 2.1, 9.7, 11.8, 0], [0.5, 2.1, 5.1, 7.4, 0], [1.4, 2.1, 0.6, 2.9, 0]] },
  { from: 3.4, to: 5, finish: 'wood', top: 16.4, out: 0.1, windows: [] },
  { from: 5, to: 7.4, finish: 'copper', top: 16.4, out: 0.1, windows: [[5.4, 7, 12.9, 15, 0], [5.4, 7, 9.6, 11.7, 0.5], [5.2, 6.8, 3.8, 8.2, 0], [5.4, 6.6, 0.5, 2.8, 0.45]] },
  { from: 7.4, to: 11, finish: 'redBrick', top: 17.2, out: 0.35, windows: [[8.4, 10.2, 13, 15.1, 0], [8.3, 10.1, 9.7, 11.8, 0], [8.9, 9.9, 7.2, 8.2, 0.2], [7.9, 8.4, 5.8, 6.4, 0]] },
  { from: 11, to: 16.9, finish: 'copper', top: 16.4, out: 0, windows: [[14, 16.2, 12.8, 14.9, 0.95], [11.5, 12.5, 12.8, 14.9, 0.9], [14, 16.2, 9.5, 11.6, 0.35], [11.5, 12.5, 9.5, 11.6, 0], [13.8, 16, 5.8, 7.9, 0.1], [11.4, 12.4, 5.8, 7.9, 0.15]] },
  { from: 16.9, to: 24, finish: 'pale', top: 16.5, out: 0.25, windows: [
    [22.3, 23.3, 12.8, 14.9, 0], [21.2, 21.7, 12.8, 14.9, 0], [19.4, 19.9, 12.8, 14.9, 0], [17.6, 18.4, 12.8, 14.9, 0], [21.2, 23.3, 11.5, 11.9, 0],
    [22.3, 23.3, 7.9, 10, 0], [21.2, 21.7, 7.9, 10, 0], [17.5, 18.6, 7.9, 10, 0.1], [21.1, 23.2, 6.8, 7.3, 0], [17.5, 18.6, 2.4, 4.7, 0.8], [21.2, 21.7, 2.4, 4.7, 0], [21.1, 23.2, 1.2, 1.7, 0]] },
  { from: 24, to: 30.3, finish: 'brown', top: 16.4, out: 0, windows: [[27.1, 29.1, 12.8, 14.8, 0], [27.1, 29.1, 9.4, 11.5, 0.8], [27.1, 29.1, 5, 7.6, 1], [27.1, 29.1, 0.8, 3.3, 0.05]] },
  { from: 53.9, to: 60.7, finish: 'pale', top: 17, out: 0.3, windows: [
    [58.3, 59.5, 12.7, 14.8, 0], [56.7, 57.9, 12.7, 14.8, 0], [55, 56.1, 12.7, 14.8, 0], [58.4, 59.6, 9.4, 11.5, 0.6], [56.8, 58, 9.4, 11.5, 0.5], [55, 56.1, 9.4, 11.5, 0],
    [57.1, 60, 4.9, 7.9, 0.1], [55, 56.1, 4.9, 7.9, 0], [59, 60.3, 0.1, 3.1, 0.8], [57.3, 58.6, 0.1, 3.1, 0.8]] },
  { from: 60.7, to: 62.9, finish: 'dark', top: 16.4, out: 0, windows: [[61.1, 62.5, 12.7, 14.8, 0], [61.1, 62.5, 9.3, 11.4, 0.7], [61.1, 62.5, 4.8, 7.9, 1], [61.1, 62.5, 0, 3.1, 1]] },
  { from: 62.9, to: 65.6, finish: 'brown', top: 16.7, out: 0.2, windows: [[63.5, 65, 12.4, 14.6, 0.3], [63.5, 65, 7.8, 10, 0.1], [63.5, 65, 2.9, 5.2, 0.2]] },
  { from: 65.6, to: 71, finish: 'brick', top: 16.5, out: 0.1, windows: [
    [68.2, 69.4, 12.2, 14.4, 0.4], [67.1, 67.6, 12.2, 14.4, 0.3], [65.9, 66.8, 12.2, 14.4, 0.1], [67.4, 69.4, 11.3, 11.8, 0], [68.2, 69.4, 8, 10.1, 0.1], [67.1, 67.6, 8, 10.1, 0],
    [67.4, 69.4, 7.1, 7.6, 0], [68.9, 70.2, 2.9, 5.1, 0.1], [68, 68.5, 2.9, 5.1, 0.1], [66.3, 67.5, 2.9, 5.1, 0], [68.5, 70.4, 1.7, 2.3, 0]] },
  { from: 71, to: 84.1, finish: 'copper', top: 16.4, out: 0, windows: [
    [72.1, 73.9, 12.7, 14.8, 0.05], [77.6, 79.4, 12.7, 14.8, 0], [80.7, 81.7, 12.7, 14.8, 0], [82.5, 83.5, 12.7, 14.8, 0],
    [75.4, 76.8, 9.2, 11.3, 0.1], [77.6, 79.4, 9.2, 11.3, 1], [80.7, 81.7, 9.2, 11.3, 0.9], [82.5, 83.5, 9.2, 11.3, 0.9], [75.4, 76.8, 5.7, 7.9, 0.4], [77.6, 79.4, 5.7, 7.9, 0.45], [80.7, 81.7, 5.7, 7.9, 0.3], [82.5, 83.5, 5.7, 7.9, 0.1]] },
  { from: 84.1, to: 88.1, finish: 'brick', top: 16.7, out: 0.2, windows: [[85, 86.9, 12.7, 14.8, 0.1], [85, 86.9, 4.9, 6.2, 0.1], [85.3, 86.1, 0.6, 2.6, 0.1]] },
]
const MIDDLE_WINDOWS = [
  [48.5, 51.7, 12.7, 14.8, 0], [46.1, 47.8, 12.7, 14.8, 0], [43.8, 44.7, 12.7, 14.8, 0], [39.8, 43, 12.7, 14.8, 0.05], [35.2, 37, 12.7, 14.8, 0], [31.2, 33.4, 12.7, 14.8, 0],
  [50, 52, 9.5, 11.5, 1], [46.1, 49.5, 9.5, 11.5, 1], [43.9, 44.9, 9.5, 11.5, 0.75], [42.3, 43.2, 9.5, 11.5, 0.75], [38.3, 41.6, 9.5, 11.5, 0.25], [35.2, 37, 9.5, 11.5, 0], [31.2, 34.5, 9.5, 11.5, 1],
  [48.7, 52.3, 5, 7.9, 0.9], [45.8, 48, 5, 7.9, 0], [38.6, 39.6, 5, 7.9, 0.8], [36.8, 37.6, 5, 7.9, 0.9], [33.7, 36.2, 5, 7.9, 0.9], [31.1, 33.2, 5, 7.9, 1],
]
/** Canopies above the pavement. */
export const CANOPIES = [[0.2, 9], [17, 30.2], [57, 75], [84.2, 88.6]]
const CANOPY = { low: -0.6, top: -0.2, reach: 2.2 }
const PORTAL = { low: 3.5, top: 4.1, reach: 1.9, to: 54.6 }
/**
 * The entrances. `above` is the shop on the upper floor, and `beside` has the windows beside the doors: from, to and the kind.
 * rooms/kvartal.js has the places of the doors.
 */
const ENTRANCES = [
  { from: 9.2, to: 16.9, burger: true, above: 'restaurant', beside: [9.7, 11, 'restaurant'] },
  { from: 75.2, to: 84, above: 'beauty', beside: [80.4, 83.2, 'empty'] },
]
/** Above this height an entrance has the same wall at each place. */
const DOORS = -1.3
const CURTAINS = [2.6, 17.2, 30, 55.4, 65.8, 72.5, 86.2]
/** Windows and doors at the pavement: from, to and the kind of the shop, which follows from the name above it. No name shows what is behind the last one. */
const SHOP_WINDOWS = [[1, 3, 'beauty'], [5.4, 7, 'beauty'], [25.8, 27.6, 'office'], [28.4, 29.2, 'office'], [57, 59.2, 'clothes'], [60, 60.6, 'clothes'], [63.3, 65.1, 'office'], [71.8, 74.6, 'office'], [85, 87.2, 'gifts']]

const PINK = [0.9, 0.045, 0.17]
const PALE_PANEL = [0.62, 0.66, 0.68]
const DEEP_RED = [0.85, 0.012, 0.02]
const SHOP_RED = [0.62, 0.02, 0.045]
const LIGHT_RED = [1.6, 0.42, 0.26]
const CREAM = [1.3, 0.95, 0.5]
const ORANGE = [1.3, 0.3, 0.03]
const HEAVY = 0.24

/** Every name on this front. `s` is the middle, `y` the base line and `d` the distance from the front. */
export const SIGNS = [
  { text: 'coop', s: 41.6, y: 5.15, height: 1.55, width: 5.2, weight: 0.3, d: -MIDDLE.back + 0.05, depth: 0.2, font: COOP, colour: WHITE },
  { text: 'H&M', s: 33.4, y: 0.75, height: 2.1, width: 3.4, weight: 0.16, lean: 0.2, d: -MIDDLE.back + 0.16, depth: 0.05, colour: LIGHT_RED },
  { text: 'SPORTLAND', s: 60.4, y: CANOPY.top, height: 0.7, width: 4.4, weight: HEAVY, d: 1.8, colour: DEEP_RED },
  { text: 'Eesti Töötukassa', s: 67.7, y: CANOPY.top, height: 0.62, width: 4.9, weight: 0.14, d: 1.8 },
  { text: 'MELIVA', s: 27.2, y: CANOPY.top, height: 0.7, width: 4, weight: 0.16, d: 1.8 },
  { text: 'myfitness', s: 20.4, y: CANOPY.top + 0.18, height: 0.7, width: 4.2, weight: 0.15, d: 1.8 },
  { text: 'DOUGLAS', s: 4.8, y: CANOPY.top, height: 0.72, width: 4.6, weight: 0.17, d: 1.8 },
  ...ENTRANCES.flatMap(({ from, to, burger }) => {
    const s = (from + to) / 2
    return [
      { text: 'kvartal', s, y: 4.12, height: 0.62, width: 4.5, weight: 0.11, d: 2.02, depth: 0.06, font: WIDE },
      { text: 'H&M', s, y: 1.7, height: 1.8, width: 3, weight: 0.17, lean: 0.2, d: 0.45, colour: DEEP_RED },
      { text: 'coop', s, y: -0.32, height: 0.72, width: 2.6, weight: 0.3, d: 0.45, font: COOP },
      ...(burger ? [{ text: 'HESBURGER', s, y: 0.92, height: 0.42, width: 3.1, weight: 0.22, d: 0.5, colour: CREAM }] : []),
    ]
  }),
]

/** `turu` is the frame of the whole front, and `ground` the height of the soil. */
export function turuFront(ctx, turu, { far, ground, random, room }) {
  const out = [turu.n[0], 0, turu.n[1]]
  const [up, down] = [[0, 1, 0], [0, -1, 0]]
  const along = (sign) => [turu.r[0] * sign, 0, turu.r[1] * sign]
  const quad = (builder, points, n, colour) => builder.poly(points.map((p) => turu.at(...p)), n, colour)
  const soil = (s, d = 1) => {
    const [x, , z] = turu.at(s, 0, d)
    return ground(x, z)
  }
  const windows = (wall, list, d) => {
    for (const [a, b, y0, y1, level] of list) framed(ctx, wall, [a, b, y0, y1], { seed: OFFICE + random(), level: Math.max(0.012, level), out: d, far })
  }

  for (const { from, to, finish, windows: list, ...body } of HOUSES) {
    shell(ctx, turu, from, to, { ...FINISH[finish], ...body, low: FLOOR - 0.5, far, gap: ENTRANCES.map((e) => ({ ...e, top: DOORS })).find((e) => e.from < to && e.to > from), inner: [from, to].some((s) => s === MIDDLE.from || s === MIDDLE.to) ? MIDDLE.back : 0.5 })
    windows(turu, list, body.out)
  }
  middle()
  portal()
  ENTRANCES.forEach(entrance)
  CANOPIES.forEach(canopy)
  shopWindows()
  for (const s of CURTAINS) lightCurtain(ctx, turu, s, 5.8, 13.2, 0.35, random, far)
  // From far away the small names are only a few pixels.
  for (const sign of SIGNS) if (!far || sign.height > 0.65) lettering(ctx.glow, turu, sign.text, { depth: 0.12, colour: NAME, font: SHOPS, ...sign, sides: !far, back: sign.d === 1.8 && !far })
  // Emblem beside the name of the employment office: an orange ball behind a white one.
  for (const [y, r, d, colour] of [[0.55, 0.36, 1.85, ORANGE], [0.22, 0.42, 1.9, WHITE]]) disc(ctx.glow, turu, { s: 71, y, r, d, colour, parts: 14 })
  ctx.metal.box(turu, 70.95, 71.05, CANOPY.top, 0.8, 1.75, 1.84, STEEL, { back: true })
  rail()

  function middle() {
    const wall = recessed(turu, MIDDLE.back)
    const { from, to } = MIDDLE
    const { colour, surface } = FINISH.blue
    ctx.plaster.surface = surfaceValue(surface, 0.4)
    face(ctx.plaster, wall, from, to, FLOOR - 0.5, ROOF, colour)
    ctx.plaster.surface = 0
    ctx.metal.box(wall, from, to, ROOF, ROOF + 0.12, -0.5, 0.05, FRAME)
    windows(wall, MIDDLE_WINDOWS, 0)
    const [a, b] = [from + 0.3, to - 0.3]
    const red = 37.6
    // H&M has both floors here on the map of the house.
    halls(wall, [red, b, 0.1, 3.4], 'clothes', 0.04)
    face(ctx.glow, wall, a, red, 0.1, 3.4, SHOP_RED, 0.04)
    halls(wall, [a, b, soil(42, -1) + 0.1, -1], 'clothes', 0.04)
    if (!far) for (const [y0, y1] of [[0.1, 3.4], [FLOOR, -1]]) {
      const bays = 15
      for (let k = 0; k <= bays; k++) ctx.metal.box(wall, a + ((b - a) * k) / bays - 0.03, a + ((b - a) * k) / bays + 0.03, y0, y1, 0, 0.14, FRAME)
    }
    ctx.metal.box(wall, from, to, -1, 0.1, 0, 0.18, BLACK)
    for (const s of [34, 42, 50]) ctx.field.add(...wall.at(s, -1.8, 2.4), '#f2f6ff', 26, 13)
  }

  /** A long glass front with one shop behind each piece of about 8 m. */
  function halls(wall, [s0, s1, y0, y1], kind, d) {
    const count = Math.max(1, Math.round((s1 - s0) / 8))
    const at = (k) => s0 + ((s1 - s0) * k) / count
    for (let k = 0; k < count; k++) pane(ctx, wall, at(k), at(k + 1), y0, y1, shopSeed(kind, random()), LIT, d)
  }

  /** Canopy and side panel around the glass of the food shop. */
  function portal() {
    const { low, top, reach, to } = PORTAL
    const { from } = MIDDLE
    ctx.plaster.box(turu, from - 0.1, to, low, top, -MIDDLE.back, reach, BLACK, { topColour: SNOW })
    ctx.plaster.box(turu, to - 0.35, to, 0, low, 0, reach, BLACK, { back: true })
    quad(ctx.glow, [[to - 0.36, 0, 0], [to - 0.36, 0, reach], [to - 0.36, low, reach], [to - 0.36, low, 0]], along(-1), PALE_PANEL)
    for (let s = from + 1; s < to - 2; s += 2.4) for (const d of [-1, 0.9]) quad(ctx.glow, [[s, low - 0.01, d], [s + 1.5, low - 0.01, d], [s + 1.5, low - 0.01, d + 0.12], [s, low - 0.01, d + 0.12]], down, STRIP)
    fringe(ctx, turu, from, to, top, reach + 0.04, random)
  }

  function entrance({ from, to, burger, above, beside: [left, right, kind] }) {
    const [low, top, reach, side] = [3.8, 5, 2, 0.35]
    const foot = -0.75
    ctx.plaster.box(turu, from, to, low, top, 0, reach, BLACK, { topColour: SNOW })
    // The frame is black outside and lit in pink inside. Its sides end above the heads of the people.
    for (const [a, b, inner, sign] of [[from, from + side, from + side, 1], [to - side, to, to - side, -1]]) {
      ctx.plaster.box(turu, a, b, foot, low, 0, reach, BLACK, { back: true })
      const s = inner + sign * 0.01
      quad(ctx.glow, [[s, foot, 0.1], [s, foot, reach], [s, low, reach], [s, low, 0.1]], along(sign), PINK)
    }
    quad(ctx.glow, [[from + side, low - 0.01, 0.1], [to - side, low - 0.01, 0.1], [to - side, low - 0.01, reach], [from + side, low - 0.01, reach]], down, PINK)
    const [a, b] = [from + side, to - side]
    const [at, base] = [0.36, soil((from + to) / 2)]
    ctx.plaster.box(turu, a, b, DOORS, low, 0, at, BLACK)
    openFront(ctx, turu, [from, to, FLOOR - 0.5, DOORS], (s0, s1, y0, y1) => face(ctx.plaster, turu, s0, s1, y0, y1, BLACK), room)
    halls(turu, [a, b, 0.15, low - 0.1], above, at + 0.01)
    const m = (a + b) / 2
    pane(ctx, turu, left, right, base + 0.05, DOORS - 0.3, shopSeed(kind, random()), LIT, 0.02)
    if (burger) face(ctx.glow, turu, m - 1.75, m + 1.75, 0.78, 1.48, SHOP_RED, at + 0.08)
    if (!far) for (let k = 0; k <= 6; k++) ctx.metal.box(turu, a + ((b - a) * k) / 6 - 0.03, a + ((b - a) * k) / 6 + 0.03, 0.15, low, at, at + 0.06, FRAME)
    fringe(ctx, turu, from, to, top, reach + 0.04, random)
    ctx.field.add(...turu.at(m, 1.5, 1.6), '#ff5a78', 9, 8)
    ctx.field.add(...turu.at(m, -1.6, 1.6), '#fff0de', 18, 10)
  }

  function canopy([from, to]) {
    const { low, top, reach } = CANOPY
    ctx.plaster.box(turu, from, to, low, top, 0, reach, BLACK, { topColour: SNOW })
    for (let s = from + 0.8; s < to - 1.6; s += 2.6) quad(ctx.glow, [[s, low - 0.01, 1.2], [s + 1.4, low - 0.01, 1.2], [s + 1.4, low - 0.01, 1.3], [s, low - 0.01, 1.3]], down, STRIP)
    fringe(ctx, turu, from, to, top, reach + 0.04, random)
    for (let s = from + 2.5; s < to; s += 6) ctx.field.add(...turu.at(s, -1.5, 2.4), '#fff0de', 13, 10)
  }

  function shopWindows() {
    for (const [a, b, behind] of SHOP_WINDOWS) {
      const { out: d } = HOUSES.find((h) => a >= h.from && a < h.to)
      const box = [a, b, soil(a) + 0.1, -1.05]
      framed(ctx, turu, box, { seed: behind === 'office' ? OFFICE + random() : shopSeed(behind, random()), level: random.range(1.05, 1.25), out: d, far })
    }
  }

  /** Thin rail in front of the tops of the houses. */
  function rail() {
    ctx.metal.box(turu, -1, LENGTH, 16, 16.06, 1.07, 1.13, MIRROR, { back: true })
    if (!far) for (let s = 0.5; s < LENGTH; s += 3) ctx.metal.box(turu, s, s + 0.04, 16, 16.04, -0.4, 1.1, MIRROR)
  }
}
