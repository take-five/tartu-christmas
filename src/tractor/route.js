/** The middle of Küüni from the corner of the square to the end of its paving behind Poe street, from OpenStreetMap. The path behind it is under snow. */
const STREET = [[38.1, 49.4], [57.8, 83.2], [100.3, 130.6], [108.2, 138.9], [159.4, 197.5], [187, 230.2]]
/** Ways of the tractor to the right of this line, when one looks away from the square. In metres. */
const [OUT, BACK] = [3.3, -0.9]
const [STEP, SMOOTH] = [0.5, 12]
const RADIUS = (OUT - BACK) / 2

function middle() {
  const points = []
  STREET.slice(1).forEach(([bx, bz], i) => {
    const [ax, az] = STREET[i]
    const count = Math.round(Math.hypot(bx - ax, bz - az) / STEP)
    for (let k = 0; k < count; k++) points.push([ax + ((bx - ax) * k) / count, az + ((bz - az) * k) / count])
  })
  return points.map((_, i) => {
    // The same number of points on both sides keeps the ends in their places.
    const reach = Math.min(SMOOTH, i, points.length - 1 - i)
    const near = points.slice(i - reach, i + reach + 1)
    return [0, 1].map((axis) => near.reduce((sum, p) => sum + p[axis], 0) / near.length)
  })
}

/** A closed way: away from the square, a turn, back to the square, and a turn. */
function wayPoints() {
  const line = middle()
  const beside = (i, right) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]
    const size = Math.hypot(b[0] - a[0], b[1] - a[1])
    return { x: line[i][0] - ((b[1] - a[1]) / size) * right, z: line[i][1] + ((b[0] - a[0]) / size) * right, dx: (b[0] - a[0]) / size, dz: (b[1] - a[1]) / size }
  }
  const lane = (right) => line.map((_, i) => beside(i, right))
  const turn = (i, side) => {
    const centre = beside(i, (OUT + BACK) / 2)
    const count = Math.round((Math.PI * RADIUS) / 0.25)
    return Array.from({ length: count - 1 }, (_, k) => {
      const a = (Math.PI * (k + 1)) / count
      const [right, ahead] = [Math.cos(a) * RADIUS * side, Math.sin(a) * RADIUS * side]
      return { x: centre.x - centre.dz * right + centre.dx * ahead, z: centre.z + centre.dx * right + centre.dz * ahead }
    })
  }
  return [...lane(OUT), ...turn(line.length - 1, 1), ...lane(BACK).reverse(), ...turn(0, -1)].map(({ x, z }) => [x, z])
}

const points = wayPoints()
/** Distance of each point from the start, and then the length of the whole way. */
const at = [0]
points.forEach(([x, z], i) => {
  const [nx, nz] = points[(i + 1) % points.length]
  at.push(at[i] + Math.hypot(nx - x, nz - z))
})
/** Length of the round in metres. */
export const LENGTH = at.at(-1)
/** The tractor comes and goes here, at the end that is far from the square. */
export const GATE = at[middle().length - 1]

/** The place { x, z } at `s` metres on the round. */
export function pointAt(s) {
  const d = ((s % LENGTH) + LENGTH) % LENGTH
  let [low, high] = [0, at.length - 1]
  while (high - low > 1) {
    const mid = (low + high) >> 1
    if (at[mid] <= d) low = mid
    else high = mid
  }
  const [a, b] = [points[low], points[high % points.length]]
  const t = (d - at[low]) / (at[high] - at[low])
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t }
}

/** The place of a tractor whose middle is at `s`: both axles are on the way. */
export function placeAt(s, axle) {
  const [front, rear] = [pointAt(s + axle), pointAt(s - axle)]
  return { x: (front.x + rear.x) / 2, z: (front.z + rear.z) / 2, heading: Math.atan2(front.x - rear.x, front.z - rear.z) }
}
