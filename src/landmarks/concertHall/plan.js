import { rectangle } from '../parts/building.js'

// The stairs and the open terrace below the glass box of the concert hall. Places are in the frame of the theatre front:
// s grows to the left for a person on the lawn, and d grows towards the lawn. Heights are in metres of the scene.
// Two photos from 2018 give the widths and heights, and the stairs of the map give the place and the lowest step.

/** [s0, s1, depth0, depth1] of the glass box, which stands on columns along two sides. */
export const BOX = [-46.3, -26.6, 28.4, 69]
/** Depth of the open space: below the front, along the street and at the back. */
export const OPEN = { front: 5, street: 4.3, back: 4.5 }
export const TERRACE = 14
/** Top of the walls below the columns. The ground beside the restaurant has the same height. */
export const PARAPET = 15
const FLIGHT = { steps: 13, tread: 0.36 }
export const STAIRS = { s0: -45.7, s1: -40.4, foot: -15.2, bottom: 10.3, landing: 1.9, wall: 0.6 }
const RISE = (TERRACE - STAIRS.bottom) / (2 * FLIGHT.steps)

/** Tops of the steps from the foot, as { d0, d1, y }. The landing is the last step of the first flight. */
export const STEPS = Array.from({ length: 2 * FLIGHT.steps }, (_, k) => {
  const second = k >= FLIGHT.steps
  const d1 = STAIRS.foot - k * FLIGHT.tread - (second ? STAIRS.landing : 0)
  return { d1, d0: d1 - FLIGHT.tread - (k === FLIGHT.steps - 1 ? STAIRS.landing : 0), y: STAIRS.bottom + (k + 1) * RISE }
})
export const TOP = STEPS.at(-1).d0

/** The two sloping parts as { d0, d1, y0, y1 }, for the handrails. */
export const FLIGHTS = [0, 1].map((i) => {
  const [first, last] = [STEPS[i * FLIGHT.steps], STEPS[(i + 1) * FLIGHT.steps - 1]]
  return { d1: first.d1, d0: last.d1 - FLIGHT.tread, y0: first.y - RISE, y1: last.y }
})

const place = (frame) => {
  const [ox, , oz] = frame.at(0, 0, 0)
  return (x, z) => [(x - ox) * frame.r[0] + (z - oz) * frame.r[1], (x - ox) * frame.n[0] + (z - oz) * frame.n[1]]
}

/** Height of the floor below the box. Beside the restaurant the ground is higher than the terrace. */
export const terraceAt = (ground) => (x, z) => Math.max(TERRACE, ground(x, z) + 0.06)

export const inTerrace = (s, d) => {
  const p = -d
  if (s < BOX[0] || s > BOX[1] || p > BOX[3]) return false
  if (p < BOX[2]) return p >= -TOP && s >= STAIRS.s0 && s <= STAIRS.s1
  return p <= BOX[2] + OPEN.front || s <= BOX[0] + OPEN.street || p >= BOX[3] - OPEN.back
}

export function hallFloors(frame, ground) {
  const at = place(frame)
  const stepAt = (x, z) => {
    const [s, d] = at(x, z)
    return s >= STAIRS.s0 && s <= STAIRS.s1 ? STEPS.find((step) => d <= step.d1 && d >= step.d0) : undefined
  }
  return [
    { covers: (x, z) => stepAt(x, z) !== undefined, height: (x, z) => stepAt(x, z)?.y ?? STAIRS.bottom },
    { covers: (x, z) => inTerrace(...at(x, z)), height: terraceAt(ground) },
  ]
}

/** The survey has a slope of 2 m where a wall stands. The ground goes down to the pavement on one side, and below the steps. */
export function hallGrades(frame, ground) {
  const at = place(frame)
  const pavement = (x, z) => {
    const [px, , pz] = frame.at(-49.5, 0, at(x, z)[1])
    return ground(px, pz)
  }
  const below = (x, z) => {
    const d = at(x, z)[1]
    // A person must be able to step from the ground to the lowest step.
    return Math.max(STAIRS.bottom - 0.02, (STEPS.find((step) => d >= step.d0)?.y ?? TERRACE) - 0.6)
  }
  return [
    { ring: rectangle(frame, -49.5, -45.2, 14, 64), height: pavement },
    { ring: rectangle(frame, -46.5, -38.3, -STAIRS.foot - 1.6, 28), height: below },
  ]
}

/** The outline of the building without the open space below the box. */
export function closedPart(ring, frame) {
  const at = place(frame)
  const [s0, s1, p0, p1] = BOX
  const under = ([x, z]) => {
    const [s, d] = at(x, z)
    return s < s1 + 0.5 && -d < p1 + 0.5
  }
  const corner = (s, p) => {
    const [x, , z] = frame.at(s, 0, -p)
    return [x, z]
  }
  const first = ring.findIndex(under)
  const [back, front] = [p1 - OPEN.back, p0 + OPEN.front]
  const inner = [corner(s1, back), corner(s0 + OPEN.street, back), corner(s0 + OPEN.street, front), corner(s1, front)]
  return [...ring.slice(0, first), ...inner, ...ring.slice(first).filter((p) => !under(p))]
}
