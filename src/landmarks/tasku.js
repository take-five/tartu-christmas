import { rgb } from '../geo/MeshBuilder.js'
import { wallOf } from '../city/facade.js'
import { rng } from '../random.js'
import { wallAcross } from '../rooms/front.js'
import { hollowed } from '../rooms/hollow.js'
import { roomsOf } from '../rooms/list.js'
import { openFront } from './kvartal/entrances.js'
import { curtain, face, flatRoof, footing, punched } from './parts/building.js'
import { frame, isFrame } from './tasku/frame.js'
import { BEYOND, BLOCK, CANOPY, ENTRANCE, LINK, ROOF, SOOLA, TERRACE, TURU, innerWalls, isBetween, isEast, masses } from './tasku/plan.js'
import { riiaFront } from './tasku/riiaFront.js'
import { HEAD, foot } from './tasku/shopWindows.js'
import { DARK_FRAME, canopy, darkGlass, panels, truss, turuFront } from './tasku/turuFront.js'

// Shopping centre between Riia, Turu and Soola streets. The fronts to Riia and Turu streets are from evening
// photos, and the heights of the roofs are from the survey data. The upper walls to Soola street and the
// yard are guesses.
export const ids = [30237894]
const STONE = rgb('#a69e90')
const STEEL = rgb('#5d6972')
/** The stone panels go round the corner. The other part of the side to Soola street is one block with windows. */
const SOOLA_PANELS = 25.4

export function build(ctx, site) {
  const rooms = roomsOf(ids[0])
  // The obstacle for the player goes around all houses of the mall, and the other houses add none.
  ctx.colliders.push({ ring: site.ring, hollow: hollowed([[...site.ring.slice(2), ...BEYOND]], rooms) })
  const { far, ring } = site
  const random = rng(ids[0])
  const { base, low } = footing(site)
  const place = { base, low, far, random, rooms, ground: site.ground }
  const mass = masses(ring)
  const windows = (wall, top, options) => punched(ctx, wall, { y0: base + 0.2, y1: base + top - 0.5, floors: Math.round(top / 4.6), bay: 5, width: 2.2, height: 1.5, sill: 1.5, random, lit: 0.25, colour: STONE, far, ...options })

  ring.forEach((_, i) => {
    const wall = wallOf(ring, i)
    // The walls of the frame reach down to the ground, and a front with doors draws the wall below them.
    if (!isFrame(i) && i !== ENTRANCE && i !== SOOLA && !isBetween(i)) face(ctx.plaster, wall, 0, wall.length, low - 0.4, base + 0.2, STEEL)
    if (isBetween(i)) {
      wallAcross(ctx, wall, rooms, (s0, s1) => face(ctx.plaster, wall, s0, s1, low - 0.4, base + 4.8, STONE))
      windows(wall, ROOF, { y0: base + 4.8, floors: 4 })
    } else if (isEast(i)) windows(wall, ROOF)
    else if (i < SOOLA) windows(wall, BLOCK)
  })
  riiaFront(ctx, ring, place)
  turuFront(ctx, wallOf(ring, TURU), place)
  frame(ctx, ring, place)
  soola(wallOf(ring, SOOLA))
  upperWalls()
  for (const [name, top] of [['main', ROOF], ['podium', TERRACE], ['strip', BLOCK], ['block', BLOCK], ['link', LINK]]) flatRoof(ctx, mass[name], base + top - 0.5, STEEL, { rim: 0.5, over: 0.1 })

  function soola(wall) {
    const L = wall.length
    windows(wall, BLOCK, { s1: SOOLA_PANELS, y0: base + CANOPY.top })
    panels(ctx, wall, { s0: SOOLA_PANELS, s1: L, base, far })
    // The map of the house has the clothes shop House along this wall.
    openFront(ctx, wall, [0, L, low - 0.4, base + HEAD], (s0, s1, y0) => {
      if (y0 < base) foot(ctx, wall, s0, s1, low, base, STONE)
      curtain(ctx, wall, { s0, s1, y0: Math.max(y0, base + 0.34), y1: base + HEAD, floors: 1, spandrel: 0, bay: 1.96, random, lit: 0.8, levels: [0.5, 1], run: 4, colour: DARK_FRAME, far, behind: ['clothes'] })
    }, { rooms, ring, ground: site.ground, far, colour: STONE })
    face(ctx.metal, wall, 0, L, base + HEAD, base + CANOPY.top, DARK_FRAME)
    canopy(ctx, wall, { s0: 0, s1: L + CANOPY.reach, ...place })
  }

  /** Dark glass above the terrace and above the lower roofs. */
  function upperWalls() {
    for (const wall of innerWalls(mass.main, ring)) darkGlass(ctx, wall, { y0: base + TERRACE - 0.5, y1: base + ROOF - 0.5, floors: 3, random, far })
    truss(ctx, wallOf(mass.main, 0), place)
    for (const name of ['strip', 'block', 'link']) {
      for (const wall of innerWalls(mass[name], ring)) face(ctx.plaster, wall, 0, wall.length, base + TERRACE - 0.5, base + (name === 'link' ? LINK : BLOCK) - 0.5, STONE)
    }
  }
}
