import { rgb } from '../../geo/MeshBuilder.js'
import { arc } from '../parts/glyphs.js'
import { lettering, widthOf } from '../parts/lettering.js'
import { NAMES, NORTH_EAST, SOUTH_EAST, STAIRS, WEST, Y } from './plan.js'
import { facing } from '../parts/windowWall.js'
import { wallOf } from './tower.js'

const LIT = [0.95, 0.95, 0.93]
const PALE = [0.62, 0.56, 0.46]
const BODY = rgb('#d9dadd')
const STEEL = rgb('#5d6166')
const [GREEN, YELLOW, BLUE, RED, WHITE] = ['#6cc52e', '#f2c21a', '#2f6fd0', '#d2262c', '#e8e6e0'].map(rgb)
/** Middle of the names, from the left end of the wall for a viewer. */
const COLUMN = 21

const [PIPEDRIVE, PILV, PARTNERS, CLICK, RAND, TUULBERG, EHITUSTRUST, PAJU, TWO] = NAMES
const CHEVRON = { v: [1, [[0, 0.62], [0.5, 0.2], [1, 0.62]]] }
/** A letter P of two lines above a short foot. */
const LAW = { P: [0.8, [[0.2, 0], [0.2, 1], [0.45, 1], ...arc(0.45, 0.72, 0.33, 0.28, 90, -90), [0.2, 0.44]], [[0.36, 0.16], [0.36, 0.84], ...arc(0.45, 0.72, 0.16, 0.13, 90, -90)], [[0, -0.12], [0.62, -0.12]]] }
const RT = { R: [0.8, [[0, 1], [0.5, 1], ...arc(0.5, 0.76, 0.24, 0.24, 90, -90), [0.34, 0.52], [0.8, 0]], [[0.22, 1], [0.22, 0]]] }

export function signs(ctx, { base, far }) {
  onTheRoof(ctx, base, far)
  const wall = wallOf(NORTH_EAST, base)
  const write = (text, y, height, { x = COLUMN, width = widthOf(text) * height, ...rest } = {}) => (
    lettering(ctx.glow, wall, text, { s: wall.length - x, y, height, width, d: 0.12, depth: 0.08, colour: PALE, sides: !far, ...rest }))
  write('P', 51.9, 2.2, { font: LAW, width: 1.7, weight: 0.09 })
  write(PILV, 49.6, 0.72, { width: 6.2 })
  write(PARTNERS, 48.5, 0.72, { width: 6 })
  write(CLICK, 44.9, 0.8, { width: 6.4, weight: 0.1 })
  write('R', 40.1, 2, { x: COLUMN - 2.4, font: RT, width: 1.7, weight: 0.2 })
  write(RAND, 41.3, 0.78, { x: COLUMN + 0.5, width: 2.7 })
  write(TUULBERG, 40.2, 0.78, { x: COLUMN + 1.3, width: 4.4 })
  for (let k = 0; k < 3; k++) write('v', 34.2 + k * 0.95, 1.9, { font: CHEVRON, width: 3, weight: 0.2 })
  write(EHITUSTRUST, 32.2, 1, { width: 6.4, weight: 0.17 })
  onTheStairs(ctx, base, far)
}

/** Above the wall towards the river, on thin legs. */
function onTheRoof(ctx, base, far) {
  const wall = wallOf(WEST, base)
  const at = { s: wall.length - 9.3, y: Y.top + 1.15, height: 2.05, width: 8.6, weight: 0.2, gap: 0.2 }
  lettering(ctx.glow, wall, PIPEDRIVE, { ...at, d: -0.3, depth: 0.02, colour: LIT, sides: false })
  // The body behind the lit fronts is what people on the other side of the tower see.
  lettering(ctx.metal, wall, PIPEDRIVE, { ...at, d: -0.6, depth: 0.28, colour: BODY, sides: !far, back: true })
  for (let k = 0; k < 7; k++) {
    const s = at.s - 4 + (k * 8) / 6
    ctx.metal.box(wall, s - 0.03, s + 0.03, Y.top - 1, Y.top + 1.3, -0.68, -0.62, STEEL, { back: true })
  }
  ctx.metal.box(wall, at.s - 4.2, at.s + 4.2, Y.top + 1.25, Y.top + 1.32, -0.68, -0.62, STEEL, { back: true })
}

/** The drone photo shows five names here and only two of them can be read. Plain blocks stand for the others. */
function onTheStairs(ctx, base, far) {
  const [right, left] = [STAIRS.ring[3], STAIRS.ring[0]]
  const wall = facing(left, right, base)
  const middle = wall.length / 2
  const write = (text, y, height, width, colour, x = middle) => lettering(ctx.paint, wall, text, { s: wall.length - x, y, height, width, d: 0.24, depth: 0.04, colour, sides: false })
  write(EHITUSTRUST, 8.8, 0.5, 3.4, GREEN, middle + 0.5)
  write(`${RAND} ${TUULBERG}`, 7, 0.45, 4.2, YELLOW)
  if (far) return
  ctx.paint.box(wall, 0.5, wall.length - 0.5, 7.75, 8.45, 0.22, 0.27, WHITE)
  for (const [y, colour, count] of [[6.2, BLUE, 9], [5.4, RED, 11]]) {
    const step = (wall.length - 1.2) / count
    for (let k = 0; k < count; k++) if (k !== 4) ctx.paint.box(wall, 0.6 + k * step, 0.6 + (k + 0.72) * step, y, y + 0.42, 0.22, 0.27, colour)
  }
}

/** Black panel with the address beside the door to the garage. */
export function address(ctx, wall, x, y) {
  const write = (text, h, height, width) => lettering(ctx.glow, wall, text, { s: wall.length - x, y: y + h, height, width, d: 0.05, depth: 0.02, colour: PALE, sides: false })
  write(PAJU, 2, 0.32, 0.75)
  write(TWO, 0.6, 1.1, 0.7)
}

/** White ring on the glass beside the main door. No photo shows what it stands for. */
export function ring(ctx, base) {
  const wall = wallOf(SOUTH_EAST, base)
  lettering(ctx.glow, wall, 'o', { s: wall.length - 6.6, y: 2.3, height: 1.3, width: 1.1, weight: 0.24, d: -1.08, depth: 0.03, colour: PALE, sides: false, font: { o: [0.8, arc(0.4, 0.4, 0.4, 0.4, 90, 450)] } })
}
