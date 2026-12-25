import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { face, frontFrame } from '../parts/building.js'
import { NARVA_MNT, RING, RIVER, STREET, Y } from './plan.js'

const GOLD = ['#b0964a', '#a18642', '#bba257'].map(rgb)
const STEEL = rgb('#8f959b')
const CAP = rgb('#24272b')
/** Fins for each metre, at the start and at the end of a wall. Photos show them closest at the corners to the streets. */
const DENSITY = { [RIVER]: [1.1, 2.6], [STREET]: [2.3, 2.8], [NARVA_MNT]: [2.8, 2.8] }
const OTHER = [2, 2]
/** Level tubes hide the walls between the rows of windows: [lowest, highest, count]. */
const TUBES = [[-0.45, 0.8, 5], [3.6, 5.1, 5], [7.25, 8.7, 5], [10.85, 14.7, 10]]

/** Golden copper fins on level tubes, in front of the three upper storeys. They stand at uneven distances. */
export function screen(ctx, { far, random }) {
  const range = [Y.soffit, Y.top - 0.12]
  RING.forEach((_, i) => {
    const wall = frontFrame(RING, i)
    fins(ctx, wall, DENSITY[i] ?? OTHER, { range, colours: GOLD, far, random })
    tubes(ctx, wall, far)
    ctx.paint.box(wall, 0, wall.length, Y.top - 0.12, Y.top, -0.35, 0.06, CAP, { back: true, topColour: SNOW })
    ctx.paint.box(wall, 0, wall.length, Y.soffit - 0.15, Y.soffit, -0.35, 0.02, STEEL, { back: true })
  })
}

/** From afar a fin is flat. Its back is visible across the roof. */
function strip(ctx, wall, s0, s1, y0, y1, d, colour) {
  face(ctx.metal, wall, s0, s1, y0, y1, colour, d)
  face(ctx.metal, { ...wall, n: wall.n.map((v) => -v) }, s0, s1, y0, y1, colour, d)
}

/** Upright fins at uneven distances over the `range` of heights. The density goes from the start of the wall to its end. */
export function fins(ctx, wall, [first, last], { range: [y0, y1], colours, far, random }) {
  for (let s = 0.12; s < wall.length - 0.12;) {
    const colour = colours[Math.floor(random() * colours.length)]
    if (far) strip(ctx, wall, s - 0.09, s + 0.09, y0, y1, 0, colour)
    else ctx.metal.box(wall, s - 0.08, s + 0.08, y0, y1, -0.22, 0, colour, { back: true, bottom: false })
    s += (1 / (first + ((last - first) * s) / wall.length)) * random.range(0.55, 1.45)
  }
}

function tubes(ctx, wall, far) {
  for (const [low, high, count] of TUBES) {
    if (far) {
      for (const y of [low, high]) strip(ctx, wall, 0, wall.length, y - 0.05, y + 0.05, -0.25, STEEL)
      continue
    }
    for (let k = 0; k < count; k++) {
      const y = low + ((high - low) * k) / (count - 1)
      ctx.metal.box(wall, 0, wall.length, y - 0.035, y + 0.035, -0.32, -0.24, STEEL, { back: true })
    }
  }
}
