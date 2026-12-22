import { Shape } from '../bus/model/Shape.js'
import { rgb } from '../geo/MeshBuilder.js'

/** Kinds of poles: lights beside the street, lights on an arm above it as well, and lights for people. */
export const POST = { car: 0, arm: 1, walk: 2 }
/** Marks of the lamps for the shader. */
export const LAMP = { none: 0, red: 1, amber: 2, green: 3 }
export const ARM = { height: 5.2, length: 4.6 }

const [GREY, BLACK, EDGE, BUTTON, OFF] = ['#6d7276', '#0b0c0d', '#d8dadb', '#d9a514', '#0f1011'].map(rgb)

/** The two figures on the lamps for people: a head { at, r } and limbs [from, to, width], in units of the radius of a lamp. y goes up. */
const FIGURES = {
  [LAMP.red]: { head: { at: [0, 0.66], r: 0.2 }, limbs: [[[0, 0.42], [0, -0.12], 0.4], [[-0.3, 0.4], [-0.3, -0.14], 0.13], [[0.3, 0.4], [0.3, -0.14], 0.13], [[-0.11, -0.1], [-0.11, -0.86], 0.18], [[0.11, -0.1], [0.11, -0.86], 0.18]] },
  [LAMP.green]: { head: { at: [0.08, 0.68], r: 0.19 }, limbs: [[[0.06, 0.45], [-0.02, -0.1], 0.34], [[0.12, 0.42], [0.46, 0.02], 0.14], [[0, 0.42], [-0.4, 0.06], 0.14], [[0.04, -0.08], [0.4, -0.84], 0.2], [[-0.04, -0.08], [-0.42, -0.8], 0.2]] },
}
/** The lamps for people are larger than those for cars, so that the figure is clear from the other side of a street. */
const [ROUND, WITH_FIGURE] = [0.105, 0.135]

/** The lit figure on a lamp of the radius r. */
function figure(shape, kind, [x, y, z], r) {
  const { head: { at, r: size }, limbs } = FIGURES[kind]
  const place = ([px, py]) => [x + px * r, y + py * r, z]
  shape.poly(Array.from({ length: 8 }, (_, k) => place([at[0] + Math.cos((k / 4) * Math.PI) * size, at[1] + Math.sin((k / 4) * Math.PI) * size])), [0, 0, -1], OFF)
  for (const [[ax, ay], [bx, by], width] of limbs) {
    const long = Math.hypot(bx - ax, by - ay)
    const [sx, sy] = [((ay - by) / long) * (width / 2), ((bx - ax) / long) * (width / 2)]
    shape.poly([place([ax + sx, ay + sy]), place([ax - sx, ay - sy]), place([bx - sx, by - sy]), place([bx + sx, by + sy])], [0, 0, -1], OFF)
  }
}

/** A box with round lamps. The model shines towards -z. */
function head(shape, [x, y, z], lamps, { board = false, figures = false } = {}) {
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
    if (figures) {
      shape.poly(ring(WITH_FIGURE, z - 0.115), [0, 0, -1], OFF)
      shape.as({ kind }, () => figure(shape, kind, [x, middle, z - 0.124], WITH_FIGURE))
    } else shape.as({ kind }, () => shape.poly(ring(ROUND, z - 0.118), [0, 0, -1], OFF))
    // A visor keeps the snow and the light of the sky away from the lamp.
    const edge = (figures ? WITH_FIGURE : ROUND) + 0.02
    const visor = ring(edge, 0, 12).map(([vx, vy]) => [vx, vy])
    for (let k = 0; k < 6; k++) {
      const [[ax, ay], [bx, by]] = [visor[k], visor[k + 1]]
      shape.poly([[ax, ay, z - 0.11], [bx, by, z - 0.11], [bx, by, z - 0.29], [ax, ay, z - 0.29]], [((ax + bx) / 2 - x) / edge, ((ay + by) / 2 - middle) / edge, 0], BLACK)
    }
  })
}

/** The model of a kind of pole at the origin, on the ground. */
export function buildPost(kind) {
  const shape = new Shape()
  const { red, amber, green } = LAMP
  if (kind === POST.walk) {
    shape.bar([[0, -0.3, 0.12], [0, 2.75, 0.12]], 0.05, GREY, 7)
    head(shape, [0, 2.15, 0], [red, green], { figures: true })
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
