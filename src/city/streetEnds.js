const keyOf = ([x, z]) => `${x.toFixed(1)},${z.toFixed(1)}`
const minus = (a, b) => [a[0] - b[0], a[1] - b[1]]
/** Cosine between two directions. */
const along = (a, b) => (a[0] * b[0] + a[1] * b[1]) / (Math.hypot(...a) * Math.hypot(...b) || 1)
const OPPOSITE = -0.8
/** A street goes on from an end when it does not lead back beside the first one. */
const BACK = 0.1

/** The end `at` (0 or 1) of a layer, with the direction from there into the street. */
function endOf(layer, at) {
  const { line } = layer
  const [point, next] = at ? [line.at(-1), line.at(-2)] : line
  return { layer, point, into: minus(next, point) }
}

/** Half the width of a street that passes this end from side to side, or 0. */
function passing(end, others) {
  const sides = others.filter((o) => Math.abs(along(o.into, end.into)) < -OPPOSITE)
  const through = sides.filter((a) => sides.some((b) => along(a.into, b.into) < OPPOSITE))
  return Math.max(0, ...through.map((o) => o.layer.width / 2))
}

function cutBack(line, at, distance) {
  const points = at ? line.toReversed() : line
  const [a, b] = points
  const length = Math.hypot(...minus(b, a))
  if (!distance || length <= distance) return line
  const moved = a.map((v, i) => (i < 2 ? v + ((b[i] - v) * distance) / length : v))
  const cut = [moved, ...points.slice(1)]
  return at ? cut.reverse() : cut
}

/**
 * Lines have round ends, which fill the corners of a bend. Where another surface goes on, the upper
 * line would put a half circle on it, so it gets a straight end there: `flat` for its start and end.
 * `layers` are in drawing order.
 */
export function withStreetEnds(layers) {
  const order = new Map(layers.map((l, i) => [l, i]))
  const ends = layers.filter((l) => l.line).flatMap((l) => [endOf(l, 0), endOf(l, 1)])
  const nodes = Map.groupBy(ends, (e) => keyOf(e.point))
  return layers.map((layer) => {
    if (!layer.line) return layer
    let { line } = layer
    const flat = [0, 1].map((at) => {
      const end = endOf(layer, at)
      const others = nodes.get(keyOf(end.point)).filter((e) => e.layer !== layer)
      if (others.some((o) => o.layer.kind === layer.kind && o.layer.width >= layer.width)) return false
      const below = others.filter((o) => o.layer.kind !== layer.kind && order.get(o.layer) < order.get(layer) && along(o.into, end.into) < BACK)
      if (!below.length) return false
      line = cutBack(line, at, passing(end, below))
      return true
    })
    return { ...layer, line, flat }
  })
}
