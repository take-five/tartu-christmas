// The streets that cars use, as a graph without dead ends: junctions, streets between them, stop lines and allowed turns.
const RANK = { trunk: 6, primary: 6, trunk_link: 5, primary_link: 5, secondary: 5, secondary_link: 4, tertiary: 4, tertiary_link: 3, unclassified: 2, residential: 1, living_street: 0 }
/** Speed where the map has none, in km/h. */
const SPEED = { residential: 40, living_street: 20 }
/** Junction nodes that are nearer to each other are one junction, in metres. */
const JOIN = 17
const INSIDE = 24
/** A stop line belongs to the junction that begins at most this far behind it. */
const BEHIND = 48
/** Beyond this distance from the area of the player a street may end. */
const FAR = 400
const MOST_LANES = 3
/** Width of the narrowest lane of a street with several lanes, in metres. */
const NARROWEST = 2.8

const lengthOf = (line) => line.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0)

export class Union {
  root = new Map()
  find(k) {
    if (!this.root.has(k)) this.root.set(k, k)
    let r = k
    while (this.root.get(r) !== r) r = this.root.get(r)
    this.root.set(k, r)
    return r
  }
  join(a, b) {
    this.root.set(this.find(a), this.find(b))
  }
}

/** Lanes in the direction of the street and against it. */
export function lanesOf(tags, oneway, width) {
  const n = (key) => Number.parseInt(tags[key] ?? '', 10) || 0
  const cap = (v) => Math.max(1, Math.min(MOST_LANES, v))
  if (oneway) return [cap(n('lanes') || (width > 6.5 ? 2 : 1)), 0]
  if (n('lanes:forward') || n('lanes:backward')) return [cap(n('lanes:forward') || n('lanes') - n('lanes:backward')), cap(n('lanes:backward') || n('lanes') - n('lanes:forward'))]
  const each = n('lanes') >= 4 ? Math.floor(n('lanes') / 2) : 1
  return [cap(each), cap(each)]
}

/** Vehicles on 1 km of one lane on an early winter evening. These numbers are estimates, because nobody published counts for them. */
const BUSY = { trunk: 9, primary: 10, trunk_link: 5, primary_link: 5, secondary: 7, secondary_link: 6, tertiary: 6, tertiary_link: 4, unclassified: 2, residential: 0.9, living_street: 0.3 }
const BUSIER = { Riia: 14, Turu: 13, 'Narva mnt': 14, 'Vabaduse pst': 11, 'Sõpruse pst': 11, Võru: 9 }
const busyness = ({ kind, name, width, oneway }) => (kind === 'living_street' && width <= 5 && !oneway ? 0 : Math.max(BUSY[kind], kind === 'residential' ? 0 : BUSIER[name] ?? 0))

const cars = (e) => RANK[e.kind] !== undefined && !e.bus_only && !e.closed

/** Directed copies of all streets for cars, in the direction of travel. */
function readEdges(streets, map) {
  return streets.edges.flatMap((e, i) => {
    if (!cars(e)) return []
    const line = []
    for (let k = 0; k < e.line.length; k += 2) line.push([e.line[k], e.line[k + 1]])
    const { tags } = map.ways.get(e.way)
    let [a, b] = [e.a ?? 0, e.b ?? 0]
    let points = line
    if (e.oneway === -1) [a, b, points] = [b, a, line.toReversed()]
    let [there, back] = lanesOf(tags, Boolean(e.oneway), e.width)
    // The page draws some streets narrower than their lanes need.
    while (there + back > (back ? 2 : 1) && e.width / (there + back) < NARROWEST) there >= back ? there-- : back--
    return [{ id: i, way: e.way, a, b, line: points, length: lengthOf(line), kind: e.kind, name: e.name, rank: RANK[e.kind], width: e.width, there, back, round: Boolean(e.roundabout),
      speed: e.speed ?? SPEED[e.kind] ?? 50, reversed: e.oneway === -1, busy: busyness(e), ways: [i + 1],
      decks: e.layer > 0 || e.bridge ? [[0, lengthOf(line)]] : [] }]
  })
}

/** Removes streets that lead to a dead end, again and again, until all of them lead on. */
export function withoutDeadEnds(edges, mayEnd) {
  let left = edges
  for (;;) {
    const [out, into] = [new Map(), new Map()]
    const add = (map, node, edge) => map.set(node, [...(map.get(node) ?? []), edge])
    for (const e of left) {
      add(out, e.a, e), add(into, e.b, e)
      if (e.back) add(out, e.b, e), add(into, e.a, e)
    }
    const goesOn = (e, node) => mayEnd(node) || (out.get(node) ?? []).some((o) => o !== e)
    const isReached = (e, node) => mayEnd(node) || (into.get(node) ?? []).some((o) => o !== e)
    const kept = left.filter((e) => goesOn(e, e.b) && isReached(e, e.a) && (!e.back || (goesOn(e, e.a) && isReached(e, e.b))))
    if (kept.length === left.length) return left
    left = kept
  }
}

/** Joins streets that meet where nothing else meets, when they have the same form. `ways` and `marks` go along with them. */
export function chains(edges, keep) {
  const at = new Map()
  for (const e of edges) for (const n of new Set([e.a, e.b])) at.set(n, [...(at.get(n) ?? []), e])
  const same = (p, q) => ['there', 'back', 'speed', 'rank', 'round', 'busy'].every((k) => p[k] === q[k]) && Math.abs(p.width - q.width) < 0.6
  const flip = (e) => ({ ...e, a: e.b, b: e.a, line: e.line.toReversed(), there: e.back, back: e.there, ways: e.ways.map((w) => -w).toReversed(), decks: e.decks.map(([s, t]) => [e.length - t, e.length - s]).toReversed(), marks: e.marks.map((m) => ({ ...m, s: e.length - m.s, way: -m.way })).toReversed() })
  const list = new Set(edges)
  for (const node of [...at.keys()]) {
    const [p, q, more] = at.get(node)
    if (more || !q || keep(node)) continue
    let [first, second] = p.b === node ? [p, q] : [q, p]
    if (first.b !== node) first = first.back ? flip(first) : first
    if (second.a !== node) second = second.back ? flip(second) : second
    if (first.b !== node || second.a !== node || first.a === second.b || !same(first, second)) continue
    const joined = { ...first, b: second.b, line: [...first.line, ...second.line.slice(1)], length: first.length + second.length, ways: [...first.ways, ...second.ways],
      decks: [...first.decks, ...second.decks.map((d) => d.map((s) => s + first.length))], marks: [...first.marks, ...second.marks.map((m) => ({ ...m, s: m.s + first.length }))] }
    list.delete(p), list.delete(q), list.add(joined)
    for (const n of [joined.a, joined.b]) at.set(n, at.get(n).map((e) => (e === p || e === q ? joined : e)))
    at.set(node, [])
  }
  return [...list]
}

/** Places of the signals along the streets: { s, way } with way 1 for traffic in the direction of the line, -1 against it, 0 for both. */
function markSignals(edges, map) {
  // At some crossings one point of the map is the crossing and its lights together.
  const both = (n) => n?.tags.traffic_signals === 'pedestrian_crossing'
  const signal = (n) => n?.tags.highway === 'traffic_signals' && !both(n)
  const crossing = (n) => n && (both(n) || ((n.tags.crossing === 'traffic_signals' || n.tags['crossing:signals'] === 'yes') && n.tags.highway !== 'traffic_signals'))
  for (const e of edges) {
    e.marks = []
    const way = map.ways.get(e.way)
    let along = 0
    e.line.forEach(([x, z], i) => {
      if (i) along += Math.hypot(x - e.line[i - 1][0], z - e.line[i - 1][1])
      const at = way.points.findIndex(([px, pz]) => Math.hypot(px - x, pz - z) < 0.08)
      const node = map.nodes.get(way.nodes[at])
      if (signal(node)) {
        const direction = { forward: 1, backward: -1 }[node.tags['traffic_signals:direction']] ?? 0
        e.marks.push({ kind: 'signal', s: along, way: e.back ? direction : 1, node: node.id })
      } else if (crossing(node)) e.marks.push({ kind: 'crossing', s: along, way: 0, node: node.id })
    })
  }
}

/** Nodes to junction numbers. Signals join all nodes between their stop lines. */
function findJunctions(edges) {
  const [union, at] = [new Union(), new Map()]
  for (const e of edges) for (const n of [e.a, e.b]) at.set(n, [...(at.get(n) ?? []), e])
  const round = new Set(edges.filter((e) => e.round).flatMap((e) => [e.a, e.b]))
  const isJunction = (n) => at.get(n).length > 2
  for (const e of edges) if (e.length < JOIN && !round.has(e.a) && !round.has(e.b) && isJunction(e.a) && isJunction(e.b) && e.a !== e.b) union.join(e.a, e.b)

  // From each stop line forward to the junction, and through it until the next stop line.
  const lines = []
  for (const e of edges) for (const m of e.marks) if (m.kind === 'signal') {
    const ahead = [[1, e.b, e.length - m.s], [-1, e.a, m.s]].filter(([way]) => (way > 0 || e.back) && (m.way === 0 || m.way === way))
    const nearest = Math.min(...ahead.map(([, , d]) => d))
    // Without a mapped direction a stop line is for the traffic towards the nearest junction.
    for (const [way, node, d] of ahead) if (m.way !== 0 || d === nearest || nearest > BEHIND) lines.push({ edge: e, way, s: m.s, node, d, id: m.node })
  }
  const reach = (start, from, budget) => {
    const found = new Map()
    const queue = [[start, budget, from]]
    while (queue.length) {
      const [n, left, by] = queue.shift()
      if ((found.get(n) ?? -1) >= left) continue
      found.set(n, left)
      for (const e of at.get(n)) {
        if (e === by || e.round || e.length > left || e.marks.some((m) => m.kind === 'signal' && m.s > 0.5 && m.s < e.length - 0.5)) continue
        queue.push([e.a === n ? e.b : e.a, left - e.length, e])
      }
    }
    return [...found.keys()].filter((n) => isJunction(n) && !round.has(n))
  }
  for (const line of lines) {
    if (line.d > BEHIND) continue
    let [node, d, by] = [line.node, line.d, line.edge]
    while (!isJunction(node) && d < BEHIND) {
      const next = at.get(node).find((e) => e !== by)
      if (!next) break
      d += next.length
      ;[node, by] = [next.a === node ? next.b : next.a, next]
    }
    if (!isJunction(node) || d > BEHIND) continue
    line.junction = node
    for (const n of reach(node, by, 34)) union.join(n, node)
  }
  // Nobody can wait on the short pieces of street inside a crossing with signals.
  const lit = new Set(lines.flatMap((l) => (l.junction === undefined ? [] : [union.find(l.junction)])))
  const short = edges.filter((e) => e.length < INSIDE && e.a !== e.b && !round.has(e.a) && !round.has(e.b) && isJunction(e.a) && isJunction(e.b))
  for (const e of short.filter((s) => lit.has(union.find(s.a)) || lit.has(union.find(s.b)))) union.join(e.a, e.b)
  return { junctionOf: (n) => union.find(n), isJunction, lines, at }
}

export { BEHIND, FAR, findJunctions, lengthOf, markSignals, readEdges }
