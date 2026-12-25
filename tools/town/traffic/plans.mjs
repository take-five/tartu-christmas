import { Union } from './graph.mjs'

/** Stop lines without a junction that are nearer to each other than this have one plan, in metres. */
const TOGETHER = 32
/** A crossing with signals belongs to the junction whose stop lines are at most this far away. */
const CROSSING = 42
/** Two crossings with their own stop lines that are nearer to each other than this have one plan: they are the two halves of a street. */
const HALVES = 12
/** A crossing at most this far behind a junction with signals changes together with them. */
const BEHIND_SIGNALS = 60
/** Cars stop this far before a crossing that has no stop line on the map. */
const BEFORE = 3.5
/** The first metres after a junction. */
const BEHIND_JUNCTION = 24
/** Streets whose directions differ by more than this have different stages, in radians. */
const ACROSS = 0.6

const round = Math.round

function placeAt(line, s) {
  let left = s
  for (let i = 1; i < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i]]
    const size = Math.hypot(bx - ax, bz - az)
    if (left <= size || i === line.length - 1) return { x: ax + ((bx - ax) * left) / size, z: az + ((bz - az) * left) / size, dx: (bx - ax) / size, dz: (bz - az) / size }
    left -= size
  }
}

/** Angle between two streets, without their direction. */
const across = (a, b) => Math.acos(Math.min(1, Math.abs(a.dx * b.dx + a.dz * b.dz)))

/** Two streets that cross get stage 0 for the one with more traffic and stage 1 for the other one. Stage 0 has the longer green light. */
function stagesOf(list) {
  const [first, second, angle] = list.flatMap((a, i) => list.slice(i + 1).map((b) => [a, b, across(a, b)])).sort((p, q) => q[2] - p[2])[0] ?? [list[0], list[0], 0]
  if (angle < ACROSS) return () => 0
  const more = first.edge.busy - second.edge.busy || first.rank - second.rank
  const [main, other] = more >= 0 ? [first, second] : [second, first]
  return (d) => (across(d, main) <= across(d, other) ? 0 : 1)
}

/** Direction of the traffic at the end of its street, because a street can bend after the stop line. */
function towards(e, { way, s, junction }, place) {
  const left = way > 0 ? e.length - s : s
  const { dx, dz } = junction === null || left > 60 ? place : placeAt(e.line, way > 0 ? e.length - 4 : 4)
  return { dx: dx * way, dz: dz * way }
}

/** The nearest stop line on the street of a crossing, before the crossing. */
function stopLineOf(walk, gates) {
  const before = gates.filter((g) => g.edge === walk.edge && (walk.s - g.s) * Math.sign(g.street) > 0 && Math.abs(walk.s - g.s) < CROSSING)
  return before.sort((a, b) => Math.abs(walk.s - a.s) - Math.abs(walk.s - b.s))[0]
}

/**
 * The signals that change together: { at: [x, z], gates, walks, follows }. `follows` is the number of a junction whose cars drive
 * over the crossings of this plan. The stages are those of that junction then. A gate is [street, distance along its line, stage] and a walk is
 * [x, z, direction of the street, half its width, stage of the street], in tenths of a metre and hundredths of a radian.
 */
export function findPlans({ outer, inner, map, junctionOf }) {
  const [gates, walks] = [[], []]
  outer.forEach((e, i) => {
    for (const m of e.marks) {
      const place = placeAt(e.line, m.s)
      if (m.kind === 'signal') gates.push({ street: (i + 1) * m.way, s: m.s, junction: m.junction, rank: e.rank, ...place, ...towards(e, m, place), edge: e })
      else walks.push({ ...place, half: e.width / 2, edge: e, i, s: m.s, node: m.node })
    }
  })
  for (const e of inner) for (const m of e.marks) if (m.kind === 'crossing') walks.push({ ...placeAt(e.line, m.s), half: e.width / 2, edge: e, node: m.node })
  // Crossings that have signals but no stop lines on the map.
  const near = (p, reach) => gates.some((g) => Math.hypot(g.x - p.x, g.z - p.z) < reach)
  const bare = walks.filter((w, i) => w.i !== undefined && !near(w, CROSSING) && walks.findIndex((o) => o.node === w.node) === i)
  for (const w of bare) for (const way of [1, ...(w.edge.back ? [-1] : [])]) {
    const s = w.s - way * BEFORE
    if (s > 2 && s < w.edge.length - 2) gates.push({ street: (w.i + 1) * way, s, junction: null, rank: w.edge.rank, ...placeAt(w.edge.line, s), dx: w.dx * way, dz: w.dz * way, edge: w.edge })
  }

  // Behind a junction with signals nobody stops for a second time.
  const lit = new Set(gates.map((g) => g.junction))
  const starts = (g) => (g.street > 0 ? [g.edge.a, g.s] : [g.edge.b, g.edge.length - g.s])
  const second = []
  for (let i = gates.length - 1; i >= 0; i--) {
    const [node, s] = starts(gates[i])
    if (s < BEHIND_JUNCTION && lit.has(junctionOf(node))) second.push(...gates.splice(i, 1))
  }

  const union = new Union()
  gates.forEach((g, i) => {
    union.find(i)
    gates.slice(0, i).forEach((o, k) => {
      const away = Math.hypot(g.x - o.x, g.z - o.z)
      if (g.junction !== null && o.junction !== null ? g.junction === o.junction : away < TOGETHER) union.join(i, k)
    })
  })
  for (const w of walks) {
    w.own = stopLineOf(w, gates)
    w.gate = w.own ?? gates.filter((g) => Math.hypot(g.x - w.x, g.z - w.z) < CROSSING).sort((a, b) => Math.hypot(a.x - w.x, a.z - w.z) - Math.hypot(b.x - w.x, b.z - w.z))[0]
  }
  walks.forEach((w, i) => walks.slice(0, i).forEach((v) => {
    if (w.own && v.own && Math.hypot(w.x - v.x, w.z - v.z) < HALVES) union.join(gates.indexOf(w.own), gates.indexOf(v.own))
  }))
  const groups = [...Map.groupBy(gates.keys(), (i) => union.find(i)).values()].map((members) => {
    const list = members.map((i) => gates[i])
    const junctions = new Set(list.map((g) => g.junction).filter((n) => n !== null))
    return { list, junctions, stage: stagesOf([...list, ...second.filter((g) => junctions.has(g.junction))]), mine: walks.filter((w) => list.includes(w.gate)) }
  })
  // Cars that leave a junction and come to a crossing have no stop line there.
  const leaderOf = (group) => {
    for (const { edge, own, s } of group.mine) {
      if (own || !edge.marks.some((m) => m.s === s)) continue
      for (const [node, away] of [[edge.a, s], ...(edge.back ? [[edge.b, edge.length - s]] : [])]) {
        const at = away < BEHIND_SIGNALS ? groups.findIndex((g) => g !== group && g.junctions.has(junctionOf(node))) : -1
        if (at >= 0) return at
      }
    }
    return -1
  }
  const leaders = groups.map(leaderOf)
  return groups.map(({ list, stage: own, mine }, k) => {
    const leader = leaders[k] >= 0 && leaders[leaders[k]] < 0 ? leaders[k] : -1
    const stage = leader < 0 ? own : groups[leader].stage
    const seen = new Set()
    return {
      ...(leader < 0 ? {} : { follows: leader }),
      at: ['x', 'z'].map((k) => round((list.reduce((sum, g) => sum + g[k], 0) / list.length) * 10)),
      gates: list.map((g) => [g.street, round(g.s * 10), stage(g), g.s]),
      walks: mine.filter((w) => !seen.has(w.node) && seen.add(w.node)).map((w) => [round(w.x * 10), round(w.z * 10), round(Math.atan2(w.dz, w.dx) * 100), round(w.half * 10), stage(w)]),
    }
  })
}
