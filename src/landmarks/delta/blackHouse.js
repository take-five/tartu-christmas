import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { offset } from '../../geo/polygon.js'
import { curtain, face, frontFrame } from '../parts/building.js'
import { fins } from './screen.js'
import { windows } from './storeys.js'

const DARK = rgb('#1f2226')
const FINS = ['#2b2e33', '#25282c', '#32363b'].map(rgb)
/** Scene heights. The roof is from the 3D building model. */
const Y = { soffit: -0.7, roof: 14.9, top: 15.7 }
const STOREY = 3.9

/** The house for companies, with four storeys behind black fins above a glass ground floor. */
export function blackHouse(ctx, ring, { low, far, random }) {
  const [inner, foot] = [offset(ring, -0.6), offset(ring, -1.2)]
  const level = (points, y, up, builder, colour) => builder.concave(points.map(([x, z]) => [x, y, z]), [0, up, 0], colour)
  ctx.colliders.push({ ring: foot })
  ring.forEach((_, i) => {
    const [outside, wall, glass] = [ring, inner, foot].map((r) => frontFrame(r, i))
    face(ctx.paint, glass, 0, glass.length, low, Y.soffit, DARK)
    curtain(ctx, glass, { s0: 0.1, s1: glass.length - 0.1, y0: low + 0.5, y1: Y.soffit, floors: 1, spandrel: 0, bay: 1.35, random, lit: 0.45, levels: [0.4, 0.8], run: 5, colour: DARK, far, d: 0.02, behind: 'office' })
    face(ctx.paint, wall, 0, wall.length, Y.soffit, Y.roof + 0.1, DARK)
    for (let k = 0; k < 4; k++) windows(ctx, wall, [Y.soffit + 1.2 + k * STOREY, Y.soffit + 3 + k * STOREY], { far, random })
    fins(ctx, outside, [2, 2], { range: [Y.soffit, Y.top - 0.1], colours: FINS, far, random })
    ctx.paint.box(outside, 0, outside.length, Y.top - 0.1, Y.top, -0.35, 0.04, DARK, { back: true, topColour: SNOW })
  })
  level(ring, Y.soffit, -1, ctx.paint, DARK)
  level(ring, Y.soffit + 0.02, 1, ctx.paint, DARK)
  level(inner, Y.roof, 1, ctx.snow, SNOW)
}
