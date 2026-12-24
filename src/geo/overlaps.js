import { lastOf } from '../lastOf.js'
import { area, inside } from './polygon.js'
import { Lookup, boxOf } from './Lookup.js'

const STEP = 0.008
const SAMPLES = 6
/** Houses in one step. */
const IN_STEP = 60

/**
 * Gives each house a `step`, which is how far it stands in front of its outline, and neighbours get different ones.
 * Walls, ledges and eaves of neighbours in one line would flicker in one plane.
 */
export const withSteps = (houses) => lastOf(stepped(houses))

/** The same in steps of some houses each. The generator returns the list. */
export function* stepped(houses) {
  const lookup = new Lookup(houses)
  yield
  const steps = new Map()
  for (const [i, house] of houses.entries()) {
    const taken = new Set(lookup.near(boxOf(house.ring, 0.3)).map((o) => steps.get(o)))
    let k = 0
    while (taken.has(k)) k++
    steps.set(house, k)
    if (i % IN_STEP === IN_STEP - 1) yield
  }
  return houses.map((house) => ({ ...house, step: steps.get(house) * STEP }))
}

function shareInside(ring, [x0, x1, z0, z1], outer) {
  let [all, hits] = [0, 0]
  for (let i = 0; i < SAMPLES; i++) {
    for (let k = 0; k < SAMPLES; k++) {
      const [x, z] = [x0 + ((i + 0.5) * (x1 - x0)) / SAMPLES, z0 + ((k + 0.5) * (z1 - z0)) / SAMPLES]
      if (!inside(ring, x, z)) continue
      all++
      if (inside(outer, x, z)) hits++
    }
  }
  return all ? hits / all : 0
}

/**
 * Leaves out houses that the map has a second time inside a larger house with a measured roof. A house stays when it
 * is measured and higher than the larger one.
 */
export const withoutCovered = (houses) => lastOf(uncovered(houses))

/** The same in steps of some houses each. The generator returns the list. */
export function* uncovered(houses) {
  const all = houses.map((house) => ({ house, box: boxOf(house.ring), size: area(house.ring) }))
  const large = all.filter(({ house }) => house.roof).sort((a, b) => a.box[0] - b.box[0])
  const top = ({ base, height }) => (height === undefined ? 0 : (base ?? 0) + height)
  const isOpen = ({ house, box, size }) => {
    if (house.landmark) return true
    for (const o of large) {
      // The outlines in the files are rounded, so an inner wall can be a little outside.
      if (o.box[0] > box[0] + 0.3) break
      if (o.box[1] < box[1] - 0.3 || o.box[2] > box[2] + 0.3 || o.box[3] < box[3] - 0.3 || o.size <= size) continue
      if (top(house) <= top(o.house) && shareInside(house.ring, box, o.house.ring) > 0.95) return false
    }
    return true
  }
  const open = []
  for (const [i, one] of all.entries()) {
    if (isOpen(one)) open.push(one.house)
    if (i % IN_STEP === IN_STEP - 1) yield
  }
  return open
}
