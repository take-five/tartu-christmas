import { SIZE } from '../size.js'
import { GLOWS, METAL, Shape, curve } from './Shape.js'

// An open carriage of the kind "victoria": one bench under a folded hood, and a high box for the driver in front.
// The sizes are those of usual victorias of about 1900, and the colours are a guess.
const [PAINT, LINE, UNDER, WHEEL, TYRE] = ['#1d3a2e', '#b98a3c', '#241a16', '#6d1f1c', '#1a1a1c']
const [LEATHER, SEAT, WOOD, BRASS, FLAME] = ['#1f1c1b', '#6b2a24', '#5a3a22', '#b08a45', '#ffc56e']
const [RED, GREEN, CREAM] = ['#8e2323', '#234a36', '#cbbf9f']
const FRONT = -SIZE.wheelbase / 2
const REAR = SIZE.wheelbase / 2
const HALF = SIZE.track / 2

/** The bones of the carriage. `lap` is the blanket over the knees of the passengers. */
export const BONES = ['body', 'axle', 'shafts', 'wheelFL', 'wheelFR', 'wheelRL', 'wheelRR', 'lap']
/** Where people sit: the cushion and the feet, and the eyes of the player. */
export const BENCH = { y: 1.06, z: 0.66, x: [-0.34, 0.34], floor: 0.62 }
/**
 * The driver sits at the right end of the box, as coachmen did, so the passenger on the left sees the horse and the street. The box is as low as
 * the front wheels allow. In photos of open carriages for tourists the driver also sits only about 0.3 m above the passengers. It stands above
 * the front axle, because a driver nearer to the bench would hide more of the way.
 */
export const BOX = { y: 1.42, z: -0.97, x: 0.36 }
export const EYES = { x: -0.4, y: 1.88, z: 0.7 }
/** The two lanterns beside the box, in the axes of the body. */
export const LANTERNS = [-1, 1].map((side) => [side * 0.8, 1.36, -0.77])
/** The hands of the driver are about here. Near the player Reins finds their exact place. */
export const HANDS = [0.36, 1.69, -1.33]

const both = (add) => [-1, 1].forEach(add)

/** A wheel around its axle at the origin. */
function wheel(shape, radius, spokes, segments, isRich) {
  const ring = (r, x) => Array.from({ length: segments + 1 }, (_, i) => {
    const a = (i / segments) * Math.PI * 2
    return [x, Math.sin(a) * r, Math.cos(a) * r]
  })
  const [out, inner, half] = [radius, radius - 0.055, 0.024]
  const strip = (a, b, colour, gloss) => shape.sheet([a, b], colour, gloss)
  strip(ring(out, half), ring(out, -half), TYRE, 0.5)
  strip(ring(inner, -half), ring(inner, half), WHEEL, 0.5)
  for (const x of [half, -half]) {
    const [a, b] = [ring(out, x), ring(inner, x)]
    if (x > 0) strip(b, a, WHEEL, 0.5)
    else strip(a, b, WHEEL, 0.5)
  }
  for (let i = 0; i < spokes; i++) {
    const a = ((i + 0.5) / spokes) * Math.PI * 2
    shape.bar([[0, Math.sin(a) * 0.05, Math.cos(a) * 0.05], [0, Math.sin(a) * inner, Math.cos(a) * inner]], isRich ? (t) => 0.02 - 0.006 * t : 0.018, WHEEL, 0.5, isRich ? 5 : 3)
  }
  shape.bar([[-0.1, 0, 0], [-0.085, 0, 0], [0.085, 0, 0], [0.1, 0, 0]], (t) => (t === 0 || t === 1 ? 0.012 : 0.062), WHEEL, 0.5, isRich ? 10 : 6)
  for (const x of [-1, 1]) shape.bar([[x * 0.09, 0, 0], [x * 0.125, 0, 0], [x * 0.13, 0, 0]].toSorted((a, b) => a[0] - b[0]), (t) => (t === (x < 0 ? 0 : 1) ? 0.004 : 0.034), BRASS, METAL, isRich ? 8 : 5)
}

/** A cushion with a round upper side. */
function cushion(shape, [x0, x1], y, [z0, z1], high, colour) {
  const rows = [[z1, 0], [z1, 0.7], [z1 - 0.03, 1], [(z0 + z1) / 2, 1.15], [z0 + 0.03, 1], [z0, 0.7], [z0, 0]]
  const steps = [0, 0.04, 0.5, 0.96, 1]
  shape.sheet(rows.map(([z, h]) => steps.map((t) => [x0 + (x1 - x0) * t, y + h * high * (t === 0 || t === 1 ? 0.55 : 1), z])), colour, 0.35)
}

/** A woven blanket with checks, through rows of points. */
const blanket = (shape, rows) => shape.sheet(rows, (i, k) => {
  const [a, b] = [i % 4 < 2, k % 4 < 2]
  return (i % 8 === 7 || k % 8 === 7) ? CREAM : a && b ? RED : a || b ? '#5b3029' : GREEN
}, 0.12)

function body(shape, isRich) {
  const parts = isRich ? 5 : 2
  // The tub: a low floor for the feet, and sides that rise to the back of the bench.
  const top = curve([[0, 0.74, -0.16], [0, 0.78, 0.1], [0, 0.98, 0.32], [0, 1.2, 0.62], [0, 1.42, 1.02]], parts).map(([, y, z]) => [z, y])
  const low = curve([[0, 1.0, 1.12], [0, 0.72, 0.86], [0, 0.56, 0.46], [0, 0.54, 0.05], [0, 0.6, -0.2]], parts).map(([, y, z]) => [z, y])
  both((side) => {
    const x = side < 0 ? [-0.66, -0.62] : [0.62, 0.66]
    for (const [px, isOut] of [[side * 0.66, true], [side * 0.62, false]]) {
      const [a, b] = [low.toReversed(), top].map((line) => line.map(([z, y]) => [px, y, z]))
      const right = side > 0 === isOut
      shape.sheet(right ? [a.toReversed(), b.toReversed()] : [a, b], isOut ? PAINT : SEAT, isOut ? 0.72 : 0.3)
    }
    shape.sheet(x.map((v) => top.map(([z, y]) => [v, y, z])).toReversed(), LINE, 0.6)
    if (isRich) shape.bar(top.map(([z, y]) => [side * 0.665, y - 0.05, z]), 0.007, LINE, 0.7, 4)
  })
  // Below, the floor closes the tub from the front to the back of the bench.
  shape.sheet([low.toReversed().map(([z, y]) => [-0.66, y, z]), low.toReversed().map(([z, y]) => [0.66, y, z])], PAINT, 0.6)
  shape.box([-0.62, 0.62], [0.58, BENCH.floor], [-0.2, 0.46], WOOD, 0.2)
  shape.box([-0.62, 0.62], [0.62, 0.96], [0.42, 0.9], PAINT, 0.4)
  cushion(shape, [-0.61, 0.61], 0.94, [0.36, 0.92], 0.13, SEAT)
  // The back of the bench, with a padded inner side.
  shape.sheet(curve([[0, 1.0, 0.86], [0, 1.25, 0.93], [0, 1.5, 1.02], [0, 1.56, 1.08]], 2).map(([, y, z]) => [-0.62, -0.31, 0, 0.31, 0.62].map((x, k) => [x, y, z - (k % 2 ? 0.045 : 0)]).toReversed()), SEAT, 0.35)
  shape.sheet([[1.0, 1.12], [1.3, 1.12], [1.56, 1.08]].map(([y, z]) => [-0.64, 0.64].map((x) => [x, y, z])), PAINT, 0.6)

  // The folded hood: some layers of leather over iron bows.
  for (const [i, [z, y, r]] of [[1.2, 1.5, 0.075], [1.3, 1.44, 0.07], [1.37, 1.35, 0.06]].entries()) {
    const line = curve([[-0.66, y - 0.26, z - 0.2], [-0.65, y, z - 0.02], [-0.5, y + 0.06, z + 0.02], [0.5, y + 0.06, z + 0.02], [0.65, y, z - 0.02], [0.66, y - 0.26, z - 0.2]], isRich ? 3 : 1)
    shape.bar(line, (t) => r * (0.55 + 0.45 * Math.sin(Math.PI * t) ** 0.4), i % 2 ? '#2a2624' : LEATHER, 0.45, isRich ? 7 : 4)
  }
  both((side) => shape.bar([[side * 0.68, 1.1, 0.98], [side * 0.69, 1.36, 1.06], [side * 0.68, 1.5, 1.24]], 0.012, BRASS, METAL, 4))

  // The box of the driver stands on two iron arms above the front wheels, which turn below it.
  both((side) => shape.bar(curve([[side * 0.42, 0.72, -0.16], [side * 0.42, 0.95, -0.55], [side * 0.42, 1.2, -0.75]], 3), 0.022, UNDER, 0.5, 5))
  shape.box([-0.54, 0.54], [0.94, 1.0], [-1.53, -0.1], UNDER, 0.4)
  shape.box([-0.51, 0.51], [1.0, 1.3], [-1.21, -0.71], PAINT, 0.7)
  if (isRich) both((side) => {
    for (const y of [1.05, 1.25]) shape.box(side < 0 ? [-0.516, -0.51] : [0.51, 0.516], [y - 0.006, y + 0.006], [-1.17, -0.75], LINE, 0.7)
  })
  cushion(shape, [-0.54, 0.54], 1.3, [-1.23, -0.69], 0.12, LEATHER)
  shape.bar([[-0.52, 1.38, -0.68], [-0.51, 1.52, -0.65], [0.51, 1.52, -0.65], [0.52, 1.38, -0.68]], 0.016, BRASS, METAL, 5)
  // The board for the feet and the high dashboard keep snow and mud away.
  shape.slab([[-1.19, 0.99], [-1.59, 1.12], [-1.57, 1.16], [-1.19, 1.03]].toReversed(), [-0.54, 0.54], WOOD, 0.2)
  shape.slab([[-1.57, 1.08], [-1.65, 1.48], [-1.625, 1.48], [-1.545, 1.08]].toReversed(), [-0.56, 0.56], LEATHER, 0.55)
  both((side) => shape.bar([[side * 0.46, 1.18, -1.15], [side * 0.49, 0.98, -1.49]], 0.014, UNDER, 0.5, 4))

  // Mudguards.
  both((side) => {
    const x = [side * HALF - 0.1, side * HALF + 0.1]
    const arc = (z, r, from, to) => Array.from({ length: (isRich ? 9 : 5) }, (_, i, n = isRich ? 8 : 4) => {
      const a = from + ((to - from) * i) / n
      return [r * Math.sin(a), z - r * Math.cos(a)]
    })
    const line = arc(REAR, SIZE.rear + 0.07, 0.5, 2.75)
    shape.sheet(line.map(([y, z]) => x.map((v) => [v, y + SIZE.rear, z]).toReversed()), LEATHER, 0.6)
    shape.sheet(line.map(([y, z]) => x.map((v) => [v, y + SIZE.rear - 0.012, z])), LEATHER, 0.3)
  })
  // Springs and the frame below.
  both((side) => {
    const y = SIZE.rear + 0.09
    for (const bend of [-0.075, 0.075]) shape.bar(curve([[side * 0.46, y, REAR - 0.42], [side * 0.46, y + bend, REAR], [side * 0.46, y, REAR + 0.42]], isRich ? 4 : 1), 0.02, UNDER, 0.5, 4)
    shape.bar([[side * 0.46, SIZE.rear + 0.15, REAR], [side * 0.5, 1.02, REAR]], 0.022, UNDER, 0.5, 4)
  })
  shape.bar([[-HALF, SIZE.rear, REAR], [HALF, SIZE.rear, REAR]], 0.028, UNDER, 0.5, 6)
  shape.bar(curve([[0, 0.6, REAR], [0, 0.5, 0.2], [0, 0.72, FRONT]], 3), 0.035, UNDER, 0.4, 5)
  // Steps for getting on, before the rear wheels.
  both((side) => {
    shape.box([side < 0 ? -0.84 : 0.66, side < 0 ? -0.66 : 0.84], [0.33, 0.35], [-0.02, 0.24], UNDER, 0.3)
    shape.bar([[side * 0.64, 0.56, 0.11], [side * 0.72, 0.35, 0.11]], 0.014, UNDER, 0.5, 4)
  })

  // One blanket lies over the back of the bench.
  blanket(shape, Array.from({ length: isRich ? 10 : 3 }, (_, i, n = isRich ? 9 : 2) => {
    const t = i / n
    const [y, z] = t < 0.55 ? [1.24 + 0.36 * (t / 0.55), 0.875 + 0.13 * (t / 0.55)] : [1.62 - 0.28 * ((t - 0.55) / 0.45), 1.14 + 0.02 * ((t - 0.55) / 0.45)]
    return Array.from({ length: isRich ? 13 : 5 }, (_, k, m = isRich ? 12 : 4) => [0.02 + 0.52 * (1 - k / m), y, z])
  }))
  for (const [x, y, z] of LANTERNS) lantern(shape, x, y, z, isRich)
  if (isRich) garland(shape)
}

function lantern(shape, x, y, z, isRich) {
  const side = Math.sign(x)
  const r = 0.062
  shape.box([x - r, x + r], [y - 0.09, y + 0.1], [z - r, z + r], FLAME, GLOWS)
  if (isRich) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) shape.bar([[x + a * r, y - 0.1, z + b * r], [x + a * r, y + 0.11, z + b * r]], 0.011, BRASS, METAL, 4)
  shape.box([x - r - 0.012, x + r + 0.012], [y - 0.115, y - 0.09], [z - r - 0.012, z + r + 0.012], BRASS, METAL)
  shape.bar([[x, y + 0.1, z], [x, y + 0.155, z], [x, y + 0.165, z], [x, y + 0.2, z]], (t) => [0.105, 0.035, 0.026, 0.02][Math.round(t * 3)], BRASS, METAL, 4)
  shape.bar([[x, y - 0.11, z], [x, y - 0.24, z]], 0.018, BRASS, METAL, 5)
  shape.bar([[side * 0.46, y - 0.2, z], [x, y - 0.2, z]], 0.014, UNDER, 0.5, 4)
}

/** A garland of fir with small lights goes around the back of the hood. */
function garland(shape) {
  const line = curve([[-0.7, 1.3, 1.0], [-0.6, 1.56, 1.28], [0, 1.5, 1.45], [0.6, 1.56, 1.28], [0.7, 1.3, 1.0]], 6)
  shape.bar(line, 0.035, '#1c3522', 0.05, 5)
  for (const [i, [x, y, z]] of line.entries()) {
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05 + i * 0.7
      const [dx, dy, dz] = [Math.sin(i * 2.1 + k) * 0.05, Math.sin(a) * 0.075, Math.cos(a) * 0.075]
      shape.face([[x - 0.012, y, z], [x + 0.012, y, z], [x + dx, y + dy, z + dz]], k % 2 ? '#27472c' : '#1c3522', 0.05)
      shape.face([[x + 0.012, y, z], [x - 0.012, y, z], [x + dx, y + dy, z + dz]], k % 2 ? '#27472c' : '#1c3522', 0.05)
    }
    if (i % 2) shape.box([x - 0.01, x + 0.01], [y + 0.035, y + 0.055], [z + 0.025, z + 0.045], FLAME, GLOWS)
  }
}

/** What turns with the front wheels: the axle, its springs and the plate below the box. The origin is on the ground below the axle. */
function axle(shape, isRich) {
  shape.bar([[-HALF, SIZE.front, 0], [HALF, SIZE.front, 0]], 0.028, UNDER, 0.5, 6)
  both((side) => {
    for (const bend of [-0.07, 0.07]) shape.bar(curve([[side * 0.36, 0.62, -0.38], [side * 0.36, 0.62 + bend, 0], [side * 0.36, 0.62, 0.38]], isRich ? 4 : 1), 0.02, UNDER, 0.5, 4)
    shape.bar([[side * 0.36, SIZE.front, 0], [side * 0.36, 0.56, 0]], 0.03, UNDER, 0.5, 4)
  })
  shape.bar([[0, 0.7, 0], [0, 0.76, 0], [0, 0.945, 0]], (t) => (t < 1 ? 0.24 : 0.2), UNDER, 0.4, isRich ? 12 : 6)
  shape.bar([[-0.42, 0.6, -0.36], [0.42, 0.6, -0.36]], 0.026, UNDER, 0.5, 5)
}

/** The shafts go from the axle to the harness. The origin is their hinge, and the length is that to the saddle of the horse. */
function shafts(shape, isRich) {
  const reach = SIZE.shafts - 0.36
  both((side) => {
    shape.bar(curve([[side * 0.43, 0, 0], [side * 0.45, 0.02, -0.5], [side * 0.42, 0.06, -1.2], [side * 0.39, 0, -reach + 0.4], [side * 0.375, -0.02, -reach - 0.1]], isRich ? 4 : 1), (t) => 0.034 - 0.008 * t, WHEEL, 0.55, isRich ? 7 : 4)
    shape.bar([[side * 0.375, -0.02, -reach - 0.1], [side * 0.375, -0.02, -reach - 0.13]], 0.03, BRASS, METAL, 6)
  })
  shape.bar([[-0.43, 0.02, -0.22], [0.43, 0.02, -0.22]], 0.026, WHEEL, 0.55, 5)
}

/** A blanket over the knees. The origin is on the floor of the tub below the edge of the bench. */
function lap(shape, isRich) {
  const line = curve([[0, 0.7, 0.3], [0, 0.73, 0.0], [0, 0.7, -0.2], [0, 0.4, -0.27], [0, 0.1, -0.29]], isRich ? 3 : 1)
  const wide = isRich ? 17 : 5
  blanket(shape, line.toReversed().map(([, y, z], i) => Array.from({ length: wide }, (_, k) => {
    const x = 0.6 - (1.2 * k) / (wide - 1)
    // Four knees lift the cloth.
    const knee = Math.cos((Math.abs(Math.abs(x) - 0.34) - 0.1) * 14) * 0.022
    const edge = Math.max(0, Math.abs(x) - 0.52) * 1.2
    return [x, y + knee - edge, z - knee * 0.8]
  })))
}

/** The whole carriage. Each part is in the axes of its bone. `level` is 'near' or 'far'. */
export function buildCoach(level = 'near') {
  const isRich = level === 'near'
  const shape = new Shape()
  const parts = {
    body, axle, shafts, lap,
    wheelFL: () => wheel(shape, SIZE.front, 10, isRich ? 28 : 10, isRich),
    wheelFR: () => wheel(shape, SIZE.front, 10, isRich ? 28 : 10, isRich),
    wheelRL: () => wheel(shape, SIZE.rear, 14, isRich ? 32 : 12, isRich),
    wheelRR: () => wheel(shape, SIZE.rear, 14, isRich ? 32 : 12, isRich),
  }
  for (const [i, name] of BONES.entries()) {
    shape.bone = i
    parts[name](shape, isRich)
  }
  return shape
}
