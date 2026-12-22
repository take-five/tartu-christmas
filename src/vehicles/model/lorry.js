import { rgb } from '../../geo/MeshBuilder.js'
import { addWheel } from './body.js'
import { KIND } from './kinds.js'

const TRIM = rgb('#17191b')
const STEEL = rgb('#6d7175')
const BOX = rgb('#c3c7cb')
const EDGE = rgb('#8b9095')
const LAMP = rgb('#d8dce0')
const AMBER = rgb('#b8590e')
const RED = rgb('#7c0a0a')
const PLATE = rgb('#e6e8ea')
const SEAT = rgb('#24262a')
const CLOTH = rgb('#2b3442')
const SKIN = rgb('#8a6350')
const WHITE = [1, 1, 1]

/** Adds a lorry with a closed load box. The driver sits above the front axle. */
export function addLorry(solid, glass, type, level) {
  const { nose, tail, wheelbase, width, height, wheel } = type
  const near = level === 'near'
  const half = width / 2
  const [axleF, axleR] = [-wheelbase / 2, wheelbase / 2]
  const kind = (k, build) => solid.as({ kind: KIND[k] }, build)
  const cab = { half: half - 0.06, rear: nose + 1.95, top: 2.75 }

  // The cab: a front that leans back above the lamps, and round upper edges.
  const front = (y) => nose + 0.05 + Math.max(0, y - 1.35) * 0.16 + (y > 2.45 ? (y - 2.45) * 0.9 : 0)
  const ys = [0.95, 1.35, 1.5, 2.3, 2.45, cab.top]
  const pane = near ? { shape: glass, kind: 0 } : { shape: solid, kind: KIND.glass }
  const put = ({ shape, kind: k }, points, n, colour = WHITE) => shape.as({ kind: k }, () => shape.poly(points, n, colour))
  const paint = { shape: solid, kind: KIND.paint }
  const corner = 0.16
  for (let i = 1; i < ys.length; i++) {
    const [a, b] = [ys[i - 1], ys[i]]
    const inner = cab.half - corner
    const isGlass = i === 3
    put(isGlass ? pane : paint, [[-inner, a, front(a)], [inner, a, front(a)], [inner, b, front(b)], [-inner, b, front(b)]], [0, 0.1, -1])
    for (const side of [-1, 1]) {
      put(paint, [[side * inner, a, front(a)], [side * cab.half, a, front(a) + corner], [side * cab.half, b, front(b) + corner], [side * inner, b, front(b)]], [side * 0.7, 0, -0.7])
      if (i === 3) {
        const [z0, z1] = [front(1.9) + corner + 0.12, front(1.9) + corner + 0.95]
        put(paint, [[side * cab.half, a, front(a) + corner], [side * cab.half, a, z0], [side * cab.half, b, z0], [side * cab.half, b, front(b) + corner]], [side, 0, 0])
        put(pane, [[side * cab.half, a, z0], [side * cab.half, a, z1], [side * cab.half, b, z1], [side * cab.half, b, z0]], [side, 0, 0])
        put(paint, [[side * cab.half, a, z1], [side * cab.half, a, cab.rear], [side * cab.half, b, cab.rear], [side * cab.half, b, z1]], [side, 0, 0])
      } else put(paint, [[side * cab.half, a, front(a) + corner], [side * cab.half, a, cab.rear], [side * cab.half, b, cab.rear], [side * cab.half, b, front(b) + corner]], [side, 0, 0])
    }
  }
  put(paint, [[-cab.half + corner, cab.top, front(cab.top)], [cab.half - corner, cab.top, front(cab.top)], [cab.half, cab.top, front(cab.top) + corner], [cab.half, cab.top, cab.rear], [-cab.half, cab.top, cab.rear], [-cab.half, cab.top, front(cab.top) + corner]], [0, 1, 0])
  put(paint, [[-cab.half, 0.95, cab.rear], [cab.half, 0.95, cab.rear], [cab.half, cab.top, cab.rear], [-cab.half, cab.top, cab.rear]], [0, 0, 1])

  kind('trim', () => {
    // Bumper, steps, grille and the chassis.
    solid.block([-cab.half, cab.half], [0.42, 0.95], [nose, nose + 0.36], TRIM, near ? '' : '-y')
    for (const side of [-1, 1]) solid.block([Math.min(side * cab.half, side * (cab.half - 0.3)), Math.max(side * cab.half, side * (cab.half - 0.3))], [0.5, 0.95], [axleF + 0.62, cab.rear], TRIM, '-y')
    solid.poly([[-0.72, 1.0, nose + 0.04], [0.72, 1.0, nose + 0.04], [0.72, 1.32, nose + 0.04], [-0.72, 1.32, nose + 0.04]], [0, 0, -1], TRIM)
    solid.block([-0.45, 0.45], [0.62, 0.95], [nose + 0.4, tail - 0.1], TRIM, '-z+z')
    solid.block([-half + 0.1, half - 0.1], [0.5, 0.62], [tail - 0.12, tail - 0.02], TRIM)
    for (const side of [-1, 1]) {
      if (near) for (const y of [0.55, 0.8]) solid.block([side * (half - 0.08) - 0.02, side * (half - 0.08) + 0.02], [y, y + 0.09], [axleF + 0.95, axleR - 0.7], STEEL)
      solid.block([side * (cab.half + 0.14) - 0.1, side * (cab.half + 0.14) + 0.1], [1.7, 2.25], [nose + 0.12, nose + 0.26], TRIM)
      if (near) solid.bar([[side * (cab.half - 0.05), 2.3, nose + 0.36], [side * (cab.half + 0.14), 2.28, nose + 0.2]], 0.02, TRIM, 5)
    }
  })

  // The load box with metal edges.
  const [z0, z1, y0, y1] = [cab.rear + 0.12, tail, 1.0, height]
  kind('trim', () => {
    solid.block([-half, half], [y0, y1], [z0, z1], BOX)
    if (level === 'far') return
    for (const side of [-1, 1]) for (const [a, b] of [[y0, y0 + 0.09], [y1 - 0.07, y1 + 0.005]]) solid.block([side * half - 0.012, side * half + 0.012], [a, b], [z0 - 0.01, z1 + 0.01], EDGE)
    for (const x of [-half + 0.04, 0, half - 0.04]) solid.block([x - 0.035, x + 0.035], [y0, y1], [z1 - 0.01, z1 + 0.012], EDGE)
    if (near) for (const x of [-0.75, -0.3, 0.3, 0.75]) solid.bar([[x, y0 + 0.06, z1 + 0.03], [x, y1 - 0.06, z1 + 0.03]], 0.016, STEEL, 5)
  })

  const lamp = (name, [x0, x1], [a, b], z, end, colour) => kind(name, () => {
    for (const side of [-1, 1]) solid.poly([[side * x0, a, z], [side * x1, a, z], [side * x1, b, z], [side * x0, b, z]], [0, 0, end], colour)
  })
  lamp('head', [0.8, 1.04], [0.68, 0.79], nose - 0.006, -1, LAMP)
  lamp('blinker', [1.09, 1.17], [0.66, 0.82], nose - 0.006, -1, AMBER)
  lamp('tail', [0.82, 1.14], [0.68, 0.82], tail - 0.012, 1, RED)
  lamp('blinker', [0.7, 0.81], [0.68, 0.82], tail - 0.012, 1, AMBER)
  if (level !== 'far') lamp('tail', [half - 0.1, half - 0.03], [y1 - 0.13, y1 - 0.09], z1 + 0.016, 1, RED)
  const plate = (y, z, end) => kind('plate', () => solid.poly([[0.26 * -end, y, z], [-0.26 * -end, y, z], [-0.26 * -end, y + 0.112, z], [0.26 * -end, y + 0.112, z]], [0, 0, end], PLATE, [[0, 0], [1, 0], [1, 1], [0, 1]]))
  plate(0.5, nose - 0.006, -1)
  plate(0.7, tail - 0.012, 1)

  if (near) {
    kind('inside', () => {
      solid.block([-cab.half + 0.06, cab.half - 0.06], [0.97, 1.42], [nose + 0.3, nose + 0.62], SEAT)
      for (const side of [-1, 1]) solid.block([side * 0.72 - 0.26, side * 0.72 + 0.26], [1.0, 2.15], [nose + 1.3, nose + 1.45], SEAT)
    })
    solid.as({ kind: KIND.driver, move: [0, nose + 1.2, 0] }, () => {
      solid.block([-0.92, -0.52], [1.2, 1.88], [nose + 1.05, nose + 1.28], CLOTH)
      solid.block([-0.82, -0.62], [1.9, 2.16], [nose + 1.06, nose + 1.25], SKIN)
    })
  }
  const wheelAt = (axle, wide) => {
    for (const side of [-1, 1]) addWheel(solid, { x: side * (half - 0.05), axle, radius: wheel, wide, level })
  }
  wheelAt(axleF, 0.3)
  wheelAt(axleR, 0.55)
}
