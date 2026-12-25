import { OFFICE } from '../../city/facade/glass.js'
import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { face, frontFrame, pane, plainSeed } from '../parts/building.js'
import { HIGH, INNER, RING, RIVER, WINDOWS, Y } from './plan.js'

const DARK = rgb('#26292d')
const UNDERSIDE = rgb('#a9a69f')
const ROOM = 7.9
/** The stairs behind the river front have glass over all storeys. A photo shows them this far from the south end. */
const STAIRS = [103.5, 106.8]
/** Machine rooms on the roof as [corners, height], from the 3D building model. The first one is 0.8 m lower here, because photos show nothing above the screen. */
const ROOMS = [
  [[[137.5, -605.49], [131.43, -601.74], [130.8, -602.76], [136.87, -606.51]], 15],
  [[[164.56, -564.75], [163.09, -563.84], [160.78, -567.59], [162.25, -568.5]], 14.75],
  [[[136.84, -601.42], [139.52, -603.08], [142.35, -598.48], [139.67, -596.81]], 14.2],
  [[[200.88, -635.39], [203.45, -631.21], [150.93, -598.75], [148.37, -602.93]], 14.2],
  [[[157.55, -561.95], [146.04, -580.66], [149.85, -583.01], [160.47, -565.75]], 14.2],
]

/** The dark walls behind the screen, with rooms that are lit or not, and the roofs. */
export function storeys(ctx, { far, random }) {
  const level = (ring, y, up, builder, colour) => builder.concave(ring.map(([x, z]) => [x, y, z]), [0, up, 0], colour)
  INNER.forEach((_, i) => {
    const wall = frontFrame(INNER, i)
    face(ctx.paint, wall, 0, wall.length, Y.soffit, Y.terrace + 0.3, DARK)
    for (const row of WINDOWS.slice(0, 2)) windows(ctx, wall, row, { far, random, stairs: i === RIVER && STAIRS })
  })
  HIGH.forEach((_, i) => {
    const wall = frontFrame(HIGH, i)
    face(ctx.paint, wall, 0, wall.length, Y.terrace, Y.roof + 0.25, DARK)
    if (wall.length > 4) windows(ctx, wall, WINDOWS[2], { far, random })
  })
  const stairs = frontFrame(INNER, RIVER)
  pane(ctx, stairs, ...STAIRS, 0.2, 10.7, plainSeed(random, false), 0.8, 0.04)
  level(RING, Y.soffit, -1, ctx.paint, UNDERSIDE)
  // From above, a person sees the floor of the gap behind the screen.
  level(RING, Y.soffit + 0.02, 1, ctx.paint, DARK)
  level(INNER, Y.terrace, 1, ctx.snow, SNOW)
  level(HIGH, Y.roof, 1, ctx.snow, SNOW)
  for (const [ring, top] of ROOMS) {
    ring.forEach((_, i) => {
      const wall = frontFrame(ring, i)
      face(ctx.paint, wall, 0, wall.length, Y.roof - 0.05, top, DARK)
    })
    level(ring, top, 1, ctx.snow, SNOW)
  }
}

export function windows(ctx, wall, [y0, y1], { far, random, stairs }) {
  const rooms = Math.max(1, Math.round(wall.length / ROOM))
  const width = wall.length / rooms
  for (let k = 0; k < rooms; k++) {
    const [a, b] = [k * width + 0.6, (k + 1) * width - 0.6]
    const light = random() < 0.55 ? random.range(0.5, 1) : 0.02
    const count = Math.max(1, Math.round((b - a) / 1.65))
    for (let j = 0; j < count; j++) {
      const [s0, s1] = [a + ((b - a) * j) / count, a + ((b - a) * (j + 1)) / count]
      const seed = OFFICE + random()
      if (stairs && s1 > stairs[0] && s0 < stairs[1]) continue
      pane(ctx, wall, s0, s1, y0, y1, seed, light, 0.03)
      if (!far) ctx.paint.box(wall, s0 - 0.04, s0 + 0.04, y0, y1, 0.03, 0.1, DARK)
    }
  }
}
