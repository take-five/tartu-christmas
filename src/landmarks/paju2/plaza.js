import { addLamp } from '../../city/lampPosts.js'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { rgb, wallFrame } from '../../geo/MeshBuilder.js'
import { clipHalfPlane } from '../../geo/polygon.js'
import { paving } from '../parts/paving.js'
import { TOWER } from './plan.js'

const SLABS = { colour: rgb('#f2f0ec'), surface: surfaceValue(SURFACE.limestone, 0.4) }
const BLOCK = rgb('#c2c0bb')
const SOIL = rgb('#3b3029')
const [W, N, E, S] = TOWER

/** Metres of paving along the wall towards the bridge. */
const STRIP = 3.6
const [along, across] = [[S[0] - W[0], S[1] - W[1]], Math.hypot(S[0] - W[0], S[1] - W[1])]
const out = [-along[1] / across, along[0] / across]
const move = ([x, z], d) => [x + out[0] * d, z + out[1] * d]

/** The part of a strip from west to east that lies before the wall to the river, or before the paving along the wall to the bridge. */
function beforeWalls(x, z0, z1) {
  const river = [N[1] - W[1], W[0] - N[0]]
  const dot = (n) => n[0] * W[0] + n[1] * W[1]
  const plane = z1 <= W[1] ? [-river[0], -river[1], -dot(river)] : [-out[0], -out[1], -dot(out) - STRIP]
  return clipHalfPlane([[x, z0], [965, z0], [965, z1], [x, z1]], ...plane)
}

/** The slabs lie in strips with uneven ends. The ends are from the aerial photo, right within about 1 m. */
const WESTERN = [[941, 124.5, 127.5], [937, 127.5, 129.5], [936, 129.5, 131], [943.5, 131, W[1]], [936.5, W[1], 136.5], [944.5, 136.5, 142.8], [935, 142.8, 146.2], [941, 146.2, 149.5], [934.8, 149.5, 153], [936.4, 153, 155], [933.4, 155, 157.8]]
  .map(([x, z0, z1]) => beforeWalls(x, z0, z1))
const CORNER = [W, move(W, STRIP), [W[0] - STRIP / -out[0], W[1]]]
const BESIDE_BRIDGE = [W, S, move(S, STRIP), move(W, STRIP)]
const BEFORE_DOORS = [S, E, [1003.6, 146.3], [1005.6, 150], [1001.2, 156.4], [991, 158.2], [975, 158.2], move(S, STRIP)]
export const PAVED = [...WESTERN, CORNER, BESIDE_BRIDGE, BEFORE_DOORS]

/** Concrete blocks to sit on, from OpenStreetMap. */
const BLOCKS = [
  [953.9, 147.3], [993.4, 148.1], [987.5, 155.2], [934.6, 154.6], [983, 154.7], [996.9, 153.6], [959.5, 148.9], [997.9, 149.1], [990.4, 156], [965.4, 150.1],
  [969.7, 153.3], [937.9, 135], [952.5, 146.3], [978.6, 153.2], [975.6, 152.4], [935.9, 151.7], [942.4, 143.9], [989.5, 145.9], [942.9, 154.6], [944, 136.5],
  [939.3, 150], [999.8, 154.5], [1003.2, 149.9], [991.4, 152.4], [949.7, 151], [939.2, 157.1], [942.4, 128.9],
]
/** Narrow beds between the slabs. Photos show many of them, and these places are guesses. */
const BEDS = [[985, 152.6], [988.6, 153.7], [993.8, 151.2], [995, 155.3], [1000.6, 151.6], [980.4, 156.4], [945.6, 139], [941, 144.8], [945, 148], [939.6, 128.4]]
const LAMPS = [[995.4, 146.9, [-0.6, 0.8]], [977.2, 157.2, [0.5, -0.87]], [943.2, 146.9, [0.97, 0.22]]]

export function plaza(ctx, { site, far }) {
  const { ground } = site
  for (const ring of PAVED) paving(ctx, ring, ground, SLABS, far ? 6 : 2)
  const frame = (x, z) => wallFrame([x, z], [1, 0], [0, 1], ground(x, z))
  for (const [x, z] of BLOCKS) {
    ctx.colliders.push({ ring: [[x - 0.9, z - 0.3], [x + 0.9, z - 0.3], [x + 0.9, z + 0.3], [x - 0.9, z + 0.3]], y0: ground(x, z) - 0.3, y1: ground(x, z) + 0.5 })
    const at = frame(x, z)
    ctx.paint.box(at, -0.9, 0.9, 0.12, 0.5, -0.3, 0.3, BLOCK, { back: true })
    // The design shows a line of light below each block.
    ctx.glow.box(at, -0.8, 0.8, 0.04, 0.12, -0.22, 0.22, [0.75, 0.62, 0.44], { back: true, bottom: false })
  }
  if (!far) for (const [x, z] of BEDS) ctx.paint.box(frame(x, z), -1.1, 1.1, -0.1, 0.1, -0.28, 0.28, SOIL, { back: true, bottom: false })
  for (const [x, z, facing] of LAMPS) addLamp(ctx, { x, z, kind: 'mast', facing }, ground, !far)
}
