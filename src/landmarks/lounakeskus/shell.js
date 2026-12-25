import { SNOW } from '../../city/building.js'
import { face, pane, roomLights } from '../parts/building.js'
import { BEIGE, BROWN, DARK, GREY, LIGHT, PALE, RIBBED, WHITE } from './looks.js'
import { name } from './letters.js'
import { ARCH, EAST, FRAME, WEST, at, east, north, west } from './plan.js'
import { openWalls, roofs, toGround } from './walls.js'

const COLOURS = { euronics: BEIGE, stores: BEIGE, depot: BEIGE, dock: GREY, middle: GREY, screens: RIBBED, screensHigh: RIBBED, screensLow: RIBBED, offices: GREY, officesEast: GREY }
/** Walls with shops or names. Other modules draw them. */
const FRONTS = new Set(['wing.north', 'wing.west', 'shops.north', 'entrance.north', 'front.north', 'entrance2.north', 'rimi.west', 'rimi.north', 'euronics.north', 'euronics.west'])
const HOTEL = { floors: 9, foot: 38.6, head: 61.6, bay: 2.55 }

/** The outer walls as people meet them. */
export const WEST_RING = [[-26, -96], [0, -96], [0, 0], [18, 0], [18, -3.9], [113.2, -3.9], [113.2, -203.5], [91.5, -203.5], [91.5, -213.4], [51.9, -213.4], [51.9, -203.5], [12, -203.5], [12, -208], [-74.6, -208], [-74.6, -152], [-92, -152], [-92, -118], [-26, -118]]
export const EAST_RING = [[111, -5.4], [132.2, -5.4], [132.2, -9], [246, -9], [246, -7.5], [264, -7.5], [264, -19], [294.3, -19], [294.3, -131], [298.5, -131], [298.5, -148], [126.8, -148], [126.8, -203.5], [111, -203.5]]

/** Walls, roofs and the obstacles of one half of the building. */
export function shell(c, blocks, ring) {
  for (const { block, side, wall, from, to, y0, y1 } of openWalls(blocks, [...WEST, ...EAST])) {
    if (block.name === 'hotel') hotelWall(c, wall, from, to, y0, y1)
    else if (!FRONTS.has(`${block.name}.${side}`)) {
      const colour = COLOURS[block.name] ?? DARK
      if (y0 === undefined) toGround(c, wall, from, to, y1, colour)
      else face(c.ctx.plaster, wall, from, to, y0 - 0.3, y1, colour)
    }
  }
  roofs(c, blocks)
  c.solid({ ring: ring.map((p) => at(...p)) })
}

/** White panels with a dark strip beside each window, and a black band with the name. */
function hotelWall(c, wall, from, to, y0, y1) {
  const { ctx, near, random } = c
  const { floors, foot, head, bay } = HOTEL
  if (y0 === undefined) toGround(c, wall, from, to, foot, DARK)
  const low = Math.max(foot, y0 ?? foot)
  face(ctx.plaster, wall, from, to, low, head, WHITE)
  face(ctx.plaster, wall, from, to, head, y1, DARK)
  const count = Math.round((to - from) / bay)
  const [step, storey] = [(to - from) / count, (head - foot) / floors]
  for (let f = 0; f < floors; f++) {
    const y = foot + f * storey + 0.5
    if (y < low) continue
    roomLights(count, { random, lit: 0.4, run: 1 }).forEach(({ seed, level }, k) => {
      const s = from + (k + 0.5) * step
      pane(ctx, wall, s - 0.6, s + 0.6, y, y + 1.75, seed, level, 0.02)
      if (near) face(ctx.plaster, wall, s + 0.6, s + 1, y, y + 1.75, DARK, 0.02)
    })
  }
}

export function hotelSigns(c) {
  name(c, north(-131), 'HOTELL SOPHIA', { s: 278, y: 62.3, height: 1.25, colour: LIGHT.white, far: true })
  name(c, east(298.5), 'HOTELL SOPHIA', { s: -139.5, y: 62.3, height: 1.1, colour: LIGHT.white, far: true })
  name(c, west(258.4), 'SOPHIA', { s: -139.5, y: 62.3, height: 1.2, colour: LIGHT.white, far: true })
}

/** The round roof above the hall. Its west end is a window. */
export function arch({ ctx, near }) {
  const { s0, s1, middle, half, eave, rise } = ARCH
  const parts = near ? 14 : 7
  const point = (k) => {
    const a = Math.PI * (k / parts)
    return [middle - Math.cos(a) * half, eave + Math.sin(a) * rise, a]
  }
  const [ends] = [[west(s0), east(s1)]]
  for (let k = 0; k < parts; k++) {
    const [[d0, y0, a0], [d1, y1, a1]] = [point(k), point(k + 1)]
    const m = (a0 + a1) / 2
    const [out, up] = [-Math.cos(m) / half, Math.sin(m) / rise]
    const l = Math.hypot(out, up)
    ctx.snow.poly([FRAME.at(s0, y0, d0), FRAME.at(s1, y0, d0), FRAME.at(s1, y1, d1), FRAME.at(s0, y1, d1)], [(FRAME.n[0] * out) / l, up / l, (FRAME.n[1] * out) / l], SNOW)
    ends.forEach((wall, i) => ctx.plaster.poly([wall.at(d0, eave - 0.3), wall.at(d1, eave - 0.3), wall.at(d1, y1), wall.at(d0, y0)], [wall.n[0], 0, wall.n[1]], i ? GREY : BROWN))
  }
  const wall = west(s0)
  const bays = 8
  for (let k = 0; k < bays; k++) {
    const [a, b] = [middle - 12 + k * 3, middle - 9 + k * 3]
    const top = eave + rise * Math.sqrt(1 - (Math.max(Math.abs(a - middle), Math.abs(b - middle)) / half) ** 2) - 0.6
    pane(ctx, wall, a + 0.08, b - 0.08, eave + 0.2, top, 0.97, 0.5, 0.05)
    if (near) ctx.metal.box(wall, a - 0.08, a + 0.08, eave + 0.2, top, 0, 0.12, PALE)
  }
}
