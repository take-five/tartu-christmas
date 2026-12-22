import { closestOnSegment } from '../geo/polygon.js'

const PATH_REACH = 12
/** Benches closer than this belong to one group. */
const GROUP_REACH = 7

const unit = ([x, z]) => {
  const length = Math.hypot(x, z) || 1
  return [x / length, z / length]
}

function towardsPath({ x, z }, roads) {
  let [best, facing] = [PATH_REACH, [0, 1]]
  for (const { line } of roads) {
    for (let i = 1; i < line.length; i++) {
      const p = closestOnSegment(x, z, line[i - 1], line[i])
      const d = Math.hypot(p[0] - x, p[1] - z)
      if (d < best && d > 0.05) [best, facing] = [d, [(p[0] - x) / d, (p[1] - z) / d]]
    }
  }
  return facing
}

function groupsOf(benches) {
  const left = new Set(benches)
  const groups = []
  for (const first of left) {
    left.delete(first)
    const group = [first]
    for (const a of group) {
      for (const b of left) {
        if (Math.hypot(a.x - b.x, a.z - b.z) > GROUP_REACH) continue
        left.delete(b)
        group.push(b)
      }
    }
    groups.push(group)
  }
  return groups
}

/** The direction across a straight row, or null. */
function acrossRow(group) {
  if (group.length < 2) return null
  let ends = [group[0], group[1]]
  const gap = ([a, b]) => Math.hypot(a.x - b.x, a.z - b.z)
  for (const a of group) for (const b of group) if (gap([a, b]) > gap(ends)) ends = [a, b]
  const [a, b] = ends
  const across = unit([a.z - b.z, b.x - a.x])
  const straight = group.every(({ x, z }) => Math.abs((x - a.x) * across[0] + (z - a.z) * across[1]) < 0.6)
  return straight ? across : null
}

/** The middle of a circle of benches, or null. */
function middleOfCircle(group) {
  if (group.length < 4) return null
  const middle = ['x', 'z'].map((k) => group.reduce((sum, b) => sum + b[k], 0) / group.length)
  const radii = group.map((b) => Math.hypot(b.x - middle[0], b.z - middle[1]))
  return Math.min(...radii) > 2 && Math.max(...radii) < Math.min(...radii) * 1.6 ? middle : null
}

/**
 * Adds `facing` to each bench. Most mapped benches have no direction, and people place
 * them in rows and circles. One rule per bench would turn neighbours in different ways.
 */
export function aimBenches(benches, roads) {
  const facings = new Map()
  for (const group of groupsOf(benches)) {
    const middle = middleOfCircle(group)
    const across = acrossRow(group)
    // The whole row looks to the side where most of its paths are.
    const paths = group.map((b) => towardsPath(b, roads))
    const side = across && paths.reduce((sum, p) => sum + p[0] * across[0] + p[1] * across[1], 0) < 0 ? -1 : 1
    group.forEach((b, i) => {
      if (b.direction !== undefined) {
        const a = (b.direction * Math.PI) / 180
        facings.set(b, [Math.sin(a), -Math.cos(a)])
      } else if (middle) facings.set(b, unit([middle[0] - b.x, middle[1] - b.z]))
      else facings.set(b, across ? [across[0] * side, across[1] * side] : paths[i])
    })
  }
  return benches.map((b) => ({ ...b, facing: facings.get(b) }))
}
