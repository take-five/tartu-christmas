/** Two streets that point in nearly opposite directions at a junction. A car does not turn back there. */
const BACK = -0.93
/** A way through a junction that is much longer than the straight line goes around an island. */
const DETOUR = 1.9

const unit = ([ax, az], [bx, bz]) => {
  const size = Math.hypot(bx - ax, bz - az) || 1
  return [(bx - ax) / size, (bz - az) / size]
}

/**
 * The allowed turns of each junction, as numbers of streets: [from, to, from, to, ...]. A street is its place in `outer` plus 1,
 * and negative for traffic against its line. `numbers` has the number of the junction of each node.
 */
export function findTurns({ inner, outer, junctionOf, isJunction, bans, ways, nodes }) {
  const list = new Map()
  const numbers = new Map()
  const at = (node) => {
    const key = isJunction(node) ? junctionOf(node) : node
    if (!list.has(key)) list.set(key, { into: [], out: [], number: list.size })
    numbers.set(node, list.get(key).number)
    return list.get(key)
  }
  const ends = new Map()
  for (const e of outer) for (const n of [e.a, e.b]) ends.set(n, (ends.get(n) ?? 0) + 1)
  outer.forEach((e, i) => {
    const directed = [[i + 1, e.a, e.b, e.line, e.ways, true], ...(e.back ? [[-i - 1, e.b, e.a, e.line.toReversed(), e.ways.map((w) => -w).toReversed(), false]] : [])]
    for (const [id, from, to, line, parts] of directed) {
      const way = (part) => ways[Math.abs(part) - 1]
      // Nothing goes on where the map ends.
      if (isJunction(from) || ends.get(from) > 1) at(from).out.push({ id, node: from, dir: unit(line[0], line[1]), way: way(parts[0]), place: line[0] })
      if (isJunction(to) || ends.get(to) > 1) at(to).into.push({ id, node: to, dir: unit(line.at(-2), line.at(-1)), way: way(parts.at(-1)), place: line.at(-1) })
    }
  })
  const steps = new Map()
  for (const e of inner) for (const [from, to, open] of [[e.a, e.b, true], [e.b, e.a, e.back]]) if (open) steps.set(from, [...(steps.get(from) ?? []), { to, length: e.length, way: e.way }])
  const banned = new Set(bans.filter(([kind]) => kind?.startsWith('no_')).map(([, from, via, to]) => `${from}|${via}|${to}`))
  const only = Map.groupBy(bans.filter(([kind]) => kind?.startsWith('only_')), ([, from, via]) => `${from}|${via}`)
  const osm = (node) => nodes[node][0]
  const allowed = (from, node, to) => !banned.has(`${from}|${osm(node)}|${to}`) && (only.get(`${from}|${osm(node)}`)?.some(([, , , way]) => way === to) ?? true)

  /** Shortest ways from the end of a street through the junction: node to { length, way }. */
  const through = ({ node, way }) => {
    const best = new Map([[`${node}|${way}`, { node, way, length: 0 }]])
    const queue = [best.values().next().value]
    while (queue.length) {
      queue.sort((a, b) => a.length - b.length)
      const now = queue.shift()
      for (const step of steps.get(now.node) ?? []) {
        if (!allowed(now.way, now.node, step.way)) continue
        const next = { node: step.to, way: step.way, length: now.length + step.length }
        const key = `${next.node}|${next.way}`
        if ((best.get(key)?.length ?? Infinity) <= next.length) continue
        best.set(key, next)
        queue.push(next)
      }
    }
    return [...best.values()]
  }

  const turns = [...list.values()].map(({ into, out }) => into.flatMap((from) => {
    const reached = through(from)
    const fits = (sharpest) => out.filter((to) => {
      if (to.id === -from.id) return false
      const [dx, dz] = [to.place[0] - from.place[0], to.place[1] - from.place[1]]
      const straight = Math.hypot(dx, dz)
      if (reached.every((r) => r.node !== to.node || r.length > straight * DETOUR + 6 || !allowed(r.way, to.node, to.way))) return false
      const turned = from.dir[0] * to.dir[0] + from.dir[1] * to.dir[1]
      return turned > sharpest
    })
    const usual = fits(BACK)
    // Where a sharp turn is the only way on, cars take it.
    const found = usual.length ? usual : fits(-1.1)
    return found.flatMap((to) => [from.id, to.id])
  }))
  return { turns, numbers }
}
