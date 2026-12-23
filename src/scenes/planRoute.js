import { ROOM, connect, pointOn } from '../people/network.js'
import { Route } from './Route.js'

/** Only paths this far around a walk are searched, in metres. */
const MARGIN = 90
/** A named place must have a path this near. */
const NEAR = 9
/** A walk that is this much longer than the straight way has a gap in the loaded paths. */
const DETOUR = 1.9
/** Groups like paths without cars, so a metre beside cars counts more. */
const COST = { pedestrian: 1, footway: 1.15, path: 1.3, living_street: 1.2, steps: 6, cycleway: 2 }
const BESIDE_CARS = 1.5

const costOf = ({ kind }) => COST[kind] ?? BESIDE_CARS

/** The place on the paths that is nearest to [x, z]: { edge, s, away }, or null. */
export function nearestOn(edges, [x, z]) {
  let best = { away: NEAR }
  for (const edge of edges) {
    const { box } = edge
    if (x < box[0] - best.away || x > box[1] + best.away || z < box[2] - best.away || z > box[3] + best.away) continue
    for (let s = 0; s <= edge.length; s += 1) {
      const p = pointOn(edge, s)
      const away = Math.hypot(p.x - x, p.z - z)
      if (away < best.away) best = { away, edge, s }
    }
  }
  return best.edge ? best : null
}

/** The cheapest way between two places on edges, as parts { edge, from, to }. */
function shortest(network, allowed, start, goal) {
  if (start.edge === goal.edge) return [{ edge: start.edge, from: start.s, to: goal.s }]
  const best = new Map()
  const open = []
  const reach = (node, cost, part, before) => {
    if (cost >= (best.get(node)?.cost ?? Infinity)) return
    best.set(node, { cost, part, before })
    open.push([cost, node])
  }
  const weight = costOf(start.edge)
  reach(start.edge.a, start.s * weight, { edge: start.edge, from: start.s, to: 0 })
  reach(start.edge.b, (start.edge.length - start.s) * weight, { edge: start.edge, from: start.s, to: start.edge.length })
  let found = null
  while (open.length) {
    open.sort((p, q) => q[0] - p[0])
    const [cost, node] = open.pop()
    if (cost > best.get(node).cost) continue
    if (found && cost >= found.cost) break
    for (const [end, s] of [[goal.edge.a, goal.s], [goal.edge.b, goal.edge.length - goal.s]]) {
      const whole = cost + s * costOf(goal.edge)
      if (end === node && whole < (found?.cost ?? Infinity)) found = { cost: whole, node, part: { edge: goal.edge, from: end === goal.edge.a ? 0 : goal.edge.length, to: goal.s } }
    }
    for (const { edge, dir } of network.exits(node)) {
      if (!allowed.has(edge)) continue
      reach(dir > 0 ? edge.b : edge.a, cost + edge.length * costOf(edge), { edge, from: dir > 0 ? 0 : edge.length, to: dir > 0 ? edge.length : 0 }, node)
    }
  }
  if (!found) return null
  const parts = [found.part]
  for (let node = found.node; node !== undefined; node = best.get(node).before) parts.unshift(best.get(node).part)
  return parts.filter(({ from, to }) => Math.abs(from - to) > 0.01)
}

/**
 * Makes a route from a list of legs: { through: [[x, z], ...] } follows the paths of the city, and { line: [[x, z], ...], room } is a
 * way without a path, as over the square, with free room on both sides in metres. Returns null while the paths are not there.
 * `crossingsOn(edge)` lists the streets on an edge.
 */
export function planRoute(legs, { network, walk, crossingsOn = () => [] }) {
  const route = new Route({ walk })
  for (const { through, line, room } of legs) {
    if (line) {
      const edge = lineEdge(line, room, walk)
      route.add(edge, 0, edge.length)
      continue
    }
    const [xs, zs] = [0, 1].map((i) => through.map((p) => p[i]))
    const [x0, x1, z0, z1] = [Math.min(...xs) - MARGIN, Math.max(...xs) + MARGIN, Math.min(...zs) - MARGIN, Math.max(...zs) + MARGIN]
    const edges = network.edges.filter(({ box }) => box[1] > x0 && box[0] < x1 && box[3] > z0 && box[2] < z1)
    const places = through.map((p) => nearestOn(edges, p))
    if (places.includes(null)) return null
    const allowed = new Set(edges)
    for (let i = 1; i < places.length; i++) {
      const parts = shortest(network, allowed, places[i - 1], places[i])
      const straight = Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1])
      if (!parts || parts.reduce((sum, { from, to }) => sum + Math.abs(to - from), 0) > straight * DETOUR + 20) return null
      for (const { edge, from, to } of parts) route.add(edge, from, to, crossingsOn(edge))
    }
  }
  return route
}

/** The same way in the other direction. */
export const reversed = (legs) => legs.toReversed().map((leg) => (leg.line ? { ...leg, line: leg.line.toReversed() } : { through: leg.through.toReversed() }))

function lineEdge(line, room, walk) {
  const digits = Math.floor(room / ROOM).toString(36)
  const [edge] = connect([{ kind: 'pedestrian', line, y: walk(...line[0], 1e3), left: digits, right: digits }]).edges
  return edge
}

/** A route that starts on the path nearest to a place. */
export function routeFrom([x, z], options, random) {
  const near = nearestOn(options.network.edges, [x, z])
  if (!near) return null
  const route = new Route(options)
  const { edge, s } = near
  const dir = s < edge.length / 2 ? 1 : -1
  route.add(edge, s, dir > 0 ? edge.length : 0)
  extend(route, options, random, 200)
  return route
}

/** Goes on along the network from the last place of a route, because a group must not disappear in front of the player. */
export function extend(route, { network, crossingsOn = () => [] }, random, length = 80) {
  const { end } = route
  const near = nearestOn(network.edges, [end.x, end.z])
  if (!near) return false
  const before = route.points.at(-4) ?? end
  const p = pointOn(near.edge, near.s)
  let { edge, s } = near
  let dir = p.dx * (end.x - before.x) + p.dz * (end.z - before.z) >= 0 ? 1 : -1
  for (let more = 0; more < length;) {
    const to = dir > 0 ? edge.length : 0
    if (Math.abs(to - s) > 0.01) route.add(edge, s, to, crossingsOn(edge))
    more += Math.abs(to - s)
    const ways = network.exits(dir > 0 ? edge.b : edge.a).filter((way) => way.edge !== edge)
    if (!ways.length) return more > 0
    const quiet = ways.filter((way) => costOf(way.edge) < BESIDE_CARS)
    ;({ edge, dir } = random.pick(quiet.length ? quiet : ways))
    s = dir > 0 ? 0 : edge.length
  }
  return true
}
