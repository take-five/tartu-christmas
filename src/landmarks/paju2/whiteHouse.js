import { SNOW } from '../../city/building.js'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { curtain, face, flatRoof, footing } from '../parts/building.js'
import { facing, windowWall } from '../parts/windowWall.js'

const WHITE = rgb('#dcdcda')
const FRAME = rgb('#eceae6')
const BLACK = rgb('#17191d')
const GREEN = rgb('#8fb52c')
const ROOF = 13
const ROWS = [[0.9, 3.2], [5, 2.6], [8.5, 2.6]]
const [CORNER, POND, END, RIVER, STREET] = [0, 2, 5, 6, 7]

/**
 * Paju 1a, a white office house of three storeys beside the bridge. The numbers of the walls follow the outline.
 * The black glass, the blank corner and the rows of windows to the pond are from photos. The end to the west is a guess.
 */
export function whiteHouse(ctx, site, random) {
  const { ring, far } = site
  const base = site.house?.base ?? site.ground(...ring[0])
  const foot = footing(site).low - 0.4 - base
  const wall = (i) => facing(ring[(i + 1) % ring.length], ring[i], base)
  const windows = (w, from, count, step, width) => windowWall(ctx, w, [0, w.length, foot, ROOF], ROWS.flatMap(([y, h]) => Array.from({ length: count }, (_, k) => ({ x: from + k * step, w: width, y, h }))), WHITE, { far, random, frame: FRAME, panes: 'side', lit: 0.18 })
  const plain = (w, x0 = 0, x1 = w.length) => face(ctx.plaster, w, w.length - x1, w.length - x0, foot, ROOF, WHITE)
  const glass = (w, x0, x1) => {
    const [s0, s1] = [w.length - x1, w.length - x0]
    face(ctx.metal, w, s0, s1, foot, 0.8, BLACK)
    curtain(ctx, w, { s0, s1, y0: 0.8, y1: 12.6, floors: 3, spandrel: 0, bay: 2, random, lit: 0.12, colour: BLACK, far })
    face(ctx.metal, w, s0, s1, 12.6, ROOF, BLACK)
  }
  ctx.colliders.push({ ring })
  ctx.plaster.surface = surfaceValue(SURFACE.plaster, 0.3)
  ring.forEach((_, i) => {
    const w = wall(i)
    if (i === POND) windows(w, 1.7, 10, 3.04, 2.5)
    else if (i === END) windows(w, 2, 3, 3.7, 2.4)
    else if (i === RIVER) {
      glass(w, 0, 31)
      plain(w, 31)
      // The sign with a black square, a green line and white letters cannot be read in the photo.
      const put = (x0, x1, y0, y1, colour) => ctx.paint.box(w, w.length - x1, w.length - x0, y0, y1, 0, 0.06, colour)
      put(32, 33.2, 10.2, 11.4, BLACK)
      put(33.4, 36.6, 11, 11.4, GREEN)
    } else if (i === STREET) {
      plain(w, 0, 5.7)
      glass(w, 5.7, w.length)
      balconies(ctx, w, far)
    } else plain(w)
  })
  flatRoof(ctx, ring, base + ROOF, WHITE)
  const pond = wall(POND)
  for (let k = 0; k < 5; k++) {
    const s = pond.length - 0.6 - k * 6.08
    ctx.glow.box(pond, s - 0.08, s + 0.08, 4.35, 4.6, 0, 0.14, [3, 2.4, 1.6], { back: true })
    ctx.field.add(...pond.at(s, 4, 1.2), '#ffd9a8', 12, 10)
  }
  if (!far) for (const x of [4, 7, 20]) ctx.metal.box(wall(RIVER), x, x + 1.4, ROOF, ROOF + 0.8, -9, -8, SNOW, { back: true })
}

/** Dark niches with railings, one above the other, and the board beside them. */
function balconies(ctx, wall, far) {
  const s = (x) => wall.length - x
  for (const y of [1, 5, 8.9]) {
    face(ctx.paint, wall, s(2.9), s(0.5), y, y + 2.7, rgb('#777a7f'), 0.02)
    if (!far) ctx.metal.box(wall, s(2.9), s(0.5), y + 0.95, y + 1.05, 0.03, 0.08, BLACK)
  }
  face(ctx.paint, wall, s(5.2), s(3.7), 3.6, 5.1, BLACK, 0.03)
}
