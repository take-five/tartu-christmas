import { blocksOf } from './furniture.js'
import { LAMP, lampHeight } from './lamps.js'
import { away, round } from './near.js'
import { ceilingAt } from './vault.js'

/**
 * The room has no map of shadows, so this makes its corners darker once, when the page builds the room: where walls meet,
 * under and beside the furniture, and where a counter or a table stands between a place and the lamps.
 * A room whose light Blender computed does not use it, see baked.js.
 */

/** How dark a corner of two walls gets, and how far from it, in metres. */
const [CORNER, CORNER_REACH] = [0.4, 0.3]
/** The same at the foot of a piece of furniture. */
const [FOOT, FOOT_REACH] = [0.62, 0.2]
/** The edge of a shadow is this wide on both sides, in metres. A place without direct light keeps the second share. */
const [SOFT, DIM] = [0.1, 0.3]
/** The lower side of a piece. */
const BELOW = 0.45

const clamp = (v) => Math.max(0, Math.min(1, v))

/** The share of the light of all lamps that reaches a place, from 0 to 1. */
function reached(lamps, blocks, p, n) {
  let [sum, free] = [1e-6, 1e-6]
  for (const lamp of lamps) {
    const to = lamp.at.map((v, k) => v - p[k])
    const d2 = to[0] ** 2 + to[1] ** 2 + to[2] ** 2
    const facing = (to[0] * n[0] + to[1] * n[1] + to[2] * n[2]) / Math.sqrt(d2)
    if (facing <= 0 || d2 > lamp.reach ** 2) continue
    const weight = (lamp.power * facing) / (d2 + 0.8)
    let open = 1
    for (const { shape, low, high } of blocks) for (const y of high - low < 0.2 ? [high] : [low + 0.2, (low + high) / 2, high]) {
      const share = (y - p[1]) / to[1]
      if (share <= 0.01 || share >= 1) continue
      open = Math.min(open, clamp((away(shape, p[0] + to[0] * share, p[2] + to[2] * share) + SOFT) / (2 * SOFT)))
    }
    sum += weight
    free += weight * open
  }
  return free / sum
}

/** Notes how dark the points from `start` on are, as the second number of their surface. A colour above 1 is light, and it stays. */
function shade(builder, start, shareOf) {
  const { position, normal, color, surf } = builder
  for (let i = start * 3; i < position.length; i += 3) {
    if (Math.max(color[i], color[i + 1], color[i + 2]) > 1) continue
    const share = shareOf([position[i], position[i + 1], position[i + 2]], [normal[i], normal[i + 1], normal[i + 2]])
    surf[(i / 3) * 2 + 1] = 1 - share
  }
}

/** The walls that a point is near to make it darker, but not the wall that it is on. */
function corners({ ring }, [x, , z], n) {
  return ring.reduce((share, a, i) => {
    const b = ring[(i + 1) % ring.length]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const across = [(b[1] - a[1]) / length, -(b[0] - a[0]) / length]
    if (Math.abs(across[0] * n[0] + across[1] * n[2]) > 0.9) return share
    const d = Math.abs((x - a[0]) * across[0] + (z - a[1]) * across[1])
    return share * (1 - CORNER * Math.exp(-d / CORNER_REACH))
  }, 1)
}

/** Call after the floor, the walls and the ceiling, and before all else. */
export function shadeWalls(builder, room, floor) {
  const blocks = blocksOf(room).map(({ shape, low, high }) => ({ shape: round(shape), low: floor + low, high: floor + high }))
  const lamps = room.lamps.map((lamp) => {
    const [x, z] = room.frame.at(...lamp.at)
    return { ...LAMP, ...lamp, at: [x, floor + lampHeight(room, lamp), z] }
  })
  shade(builder, 0, (p, n) => {
    const [x, y, z] = p
    let share = corners(room, p, n) * (DIM + (1 - DIM) * reached(lamps, blocks, p, n))
    for (const { shape, low, high } of blocks) if (y < high + 0.05) share *= 1 - FOOT * Math.exp((-Math.max(0, away(shape, x, z)) - Math.max(0, low - y) * 0.4) / FOOT_REACH)
    // The floor and the vault have no corner with themselves.
    if (Math.abs(n[1]) > 0.2) return share
    const top = ceilingAt(room, ...room.frame.local(x, z)) - (y - floor)
    return share * (1 - CORNER * Math.exp(-Math.max(0, y - floor) / CORNER_REACH)) * (1 - CORNER * 0.6 * Math.exp(-Math.max(0, top) / CORNER_REACH))
  })
}

export function shadeFurniture(builder, room, floor, start) {
  shade(builder, start, (p, n) => {
    const y = p[1] - floor
    if (n[1] < -0.5) return BELOW
    return corners(room, p, n) * (n[1] > 0.5 ? 1 : 0.55 + 0.45 * clamp(y / 0.8))
  })
}
