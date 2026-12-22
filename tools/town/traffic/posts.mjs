import { POST } from '../../../src/traffic/posts.js'

/** A pole stands this far beside the street, and for a street with several lanes a second one stands on the left. */
const EDGE = 0.75
/** The front of a car that waits must see the lights, and the pole stands a little behind the stop line. */
const AFTER = 0.8

/**
 * Poles with lights for a plan: [x, z, direction in which the light shines, kind, stage] in tenths of a metre and hundredths of
 * a radian. `isClear(x, z)` is false on lanes and houses. A pole without a free place nearby is left out.
 */
export function postsOf({ gates, walks }, network, isClear) {
  const out = []
  /** The first free place, tried from the street outwards and then along it. */
  const put = (x, z, [ox, oz], [ax, az], shines, kind, stage) => {
    for (const along of [0, 1, -1, 2, -2, 3.5, 5]) for (const off of [0, 0.6, 1.2, 2, 3]) {
      const [px, pz] = [x + ox * off + ax * along, z + oz * off + az * along]
      if (!isClear(px, pz) || out.some((p) => Math.hypot(p[0] / 10 - px, p[1] / 10 - pz) < 0.7)) continue
      out.push([Math.round(px * 10), Math.round(pz * 10), Math.round(Math.atan2(shines[1], shines[0]) * 100), kind, stage])
      return true
    }
    return false
  }
  for (const [id, , stage, s] of gates) {
    const lanes = network.lanes(id)
    const { line, street, gates: own } = lanes[0]
    const at = own.find((g) => Math.abs(g.from - s) < 0.06)?.s ?? line.length
    const [x, z] = line.pointAt(Math.min(line.length, at + AFTER))
    const [bx, bz] = line.pointAt(Math.max(0, at - 1.5))
    const size = Math.hypot(x - bx, z - bz) || 1
    const [dx, dz] = [(x - bx) / size, (z - bz) / size]
    const [right, back] = [[-dz, dx], [-dx, -dz]]
    const lane = street.width / (street.there + street.back)
    const wide = lanes.length > 1
    put(x + right[0] * (lane / 2 + EDGE), z + right[1] * (lane / 2 + EDGE), right, back, back, wide ? POST.arm : POST.car, stage)
    const left = lane * (lanes.length - 0.5) + EDGE
    if (wide && !street.back) put(x - right[0] * left, z - right[1] * left, [-right[0], -right[1]], back, back, POST.car, stage)
  }
  for (const [x, z, angle, half, stage] of walks) {
    const [dx, dz] = [Math.cos(angle / 100), Math.sin(angle / 100)]
    for (const side of [1, -1]) {
      const out = [-dz * side, dx * side]
      const away = half / 10 + EDGE
      // The light on one side shines to the people on the other side.
      put(x / 10 + out[0] * away + dx * 1.3, z / 10 + out[1] * away + dz * 1.3, out, [dx, dz], [-out[0], -out[1]], POST.walk, stage)
    }
  }
  return out
}
