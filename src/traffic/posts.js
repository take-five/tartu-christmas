import { Shape } from '../bus/model/Shape.js'
import { rgb } from '../geo/MeshBuilder.js'

/** Kinds of poles: lights beside the street, lights on an arm above it as well, and lights for people. */
export const POST = { car: 0, arm: 1, walk: 2 }
/** Marks of the lamps for the shader. */
export const LAMP = { none: 0, red: 1, amber: 2, green: 3 }
export const ARM = { height: 5.2, length: 4.6 }

const [GREY, BLACK, EDGE, BUTTON, OFF] = ['#6d7276', '#0b0c0d', '#d8dadb', '#d9a514', '#0f1011'].map(rgb)

/** A box with round lamps. The model shines towards -z. */
function head(shape, [x, y, z], lamps, { board = false } = {}) {
  const [half, step] = [0.15, 0.29]
  const top = y + step * lamps.length
  shape.block([x - half, x + half], [y, top], [z - 0.11, z + 0.09], BLACK)
  if (board) {
    shape.block([x - 0.32, x + 0.32], [y - 0.17, top + 0.17], [z + 0.02, z + 0.035], BLACK, '+x-x')
    for (const side of [-1, 1]) shape.poly([[x + side * 0.29, y - 0.14, z + 0.015], [x + side * 0.32, y - 0.17, z + 0.015], [x + side * 0.32, top + 0.17, z + 0.015], [x + side * 0.29, top + 0.14, z + 0.015]], [0, 0, -1], EDGE)
  }
  lamps.forEach((kind, i) => {
    const middle = top - step * (i + 0.5)
    const ring = (r, front, count = 10) => Array.from({ length: count }, (_, k) => {
      const a = (k / count) * Math.PI * 2
      return [x + Math.cos(a) * r, middle + Math.sin(a) * r, front]
    })
    shape.as({ kind }, () => shape.poly(ring(0.105, z - 0.118), [0, 0, -1], OFF))
    // A visor keeps the snow and the light of the sky away from the lamp.
    const visor = ring(0.125, 0, 12).map(([vx, vy]) => [vx, vy])
    for (let k = 0; k < 6; k++) {
      const [[ax, ay], [bx, by]] = [visor[k], visor[k + 1]]
      shape.poly([[ax, ay, z - 0.11], [bx, by, z - 0.11], [bx, by, z - 0.29], [ax, ay, z - 0.29]], [((ax + bx) / 2 - x) / 0.125, ((ay + by) / 2 - middle) / 0.125, 0], BLACK)
    }
  })
}

/** The model of a kind of pole at the origin, on the ground. */
export function buildPost(kind) {
  const shape = new Shape()
  const { red, amber, green } = LAMP
  if (kind === POST.walk) {
    shape.bar([[0, -0.3, 0.12], [0, 2.75, 0.12]], 0.05, GREY, 7)
    head(shape, [0, 2.15, 0], [red, green])
    shape.block([-0.05, 0.05], [1, 1.22], [0, 0.08], BUTTON)
  } else {
    const height = kind === POST.arm ? ARM.height : 3.25
    shape.bar([[0, -0.3, 0.12], [0, height, 0.12]], kind === POST.arm ? 0.075 : 0.055, GREY, 7)
    head(shape, [0, 2.3, 0], [red, amber, green])
    if (kind === POST.arm) {
      // Seen by the driver the pole is on the right side, and the arm goes to the left above the lanes. The model looks at the driver.
      shape.bar([[0, height - 0.05, 0.12], [ARM.length, height + 0.12, 0.12]], 0.05, GREY, 6)
      head(shape, [ARM.length - 0.3, height - 0.42, 0], [red, amber, green], { board: true })
    }
  }
  return shape.build()
}
