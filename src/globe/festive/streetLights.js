import { rng } from '../../random.js'
import { garland } from '../house/trims.js'
import { goldStar } from './trimmings.js'

/** Where a garland hangs over a street: both ends on the walls, [x, z, x, z]. Rüütli begins at the square, and Gildi and Ülikooli go on from it. */
const OVER = [
  [-11.6, -57.6, -21.1, -54], [-14.1, -65.7, -23.7, -62.1], [-16.6, -73.9, -26.3, -70.2], [-19.1, -82, -29, -78.3], [-24.1, -98.3, -33.4, -94.8], [-30.4, -113.4, -39.3, -111.6],
  [-32.8, -121.6, -42.1, -119.7], [-35.2, -129.8, -44.2, -127.9], [-37.7, -138, -46.8, -136.1], [-40.6, -147.3, -49.4, -143.7], [-43.2, -155.5, -52, -151.8], [-45.8, -163.6, -54.7, -159.9], [-48.3, -171.8, -57.4, -168],
  [-43.2, -106.3, -39.9, -97.5], [-59.4, -100.9, -56.2, -92.5], [-67.4, -98.1, -63.8, -88.6], [-75.6, -95.9, -72, -86.1], [-83.4, -93.2, -80.8, -83.4], [-91.4, -90.5, -88.9, -80.9], [-99.5, -87.7, -97.1, -78.5], [-107.6, -85, -105.2, -76],
  [-119.3, -69.5, -110.4, -73.1], [-115.3, -61.9, -106.8, -65.4], [-111.2, -54.4, -103.2, -57.7], [-107.2, -46.9, -99.4, -50.1], [-103.1, -39.4, -96.1, -42.2], [-99.1, -31.8, -92.6, -34.5],
]
/** Metres above the street, and how far the middle hangs down. */
const [HIGH, SAG] = [5.9, 0.75]

/** Each garland with the place [x, z] of its middle. */
export const GARLANDS = OVER.map(([ax, az, bx, bz], i) => ({ i, a: [ax, az], b: [bx, bz], middle: [(ax + bx) / 2, (az + bz) / 2] }))

/** A fir garland with lamps from wall to wall, with a star or two in it. It is there for Christmas only. */
export function addStreetGarland(ctx, { i, a, b, middle }, ground, near) {
  const random = rng(700 + i)
  const y = ground(...middle) + HIGH + 0.3 * (i % 2)
  const long = Math.hypot(b[0] - a[0], b[1] - a[1])
  const along = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
  garland(ctx, [a[0], y, a[1]], [b[0], y, b[1]], SAG, random, near, { lamps: [5.6, 3, 1], thick: 0.12 })
  // Short strings hang from it like icicles.
  for (let s = 0.6; s < long - 0.4; s += 0.62) {
    const t = s / long
    const top = y - SAG * 4 * t * (1 - t) - 0.2
    const count = 2 + Math.floor(random() * 4)
    for (let k = 0; k < count; k++) ctx.bulbs.add(a[0] + along[0] * s, top - k * 0.2, a[1] + along[1] * s, k === count - 1 ? [2.2, 3, 4.6] : [3.6, 2.4, 1.1], 0.036, 0.6)
  }
  const n = [-along[1], 0, along[0]]
  for (const face of [-1, 1]) goldStar(ctx, [middle[0], y - SAG - 0.62, middle[1]], n.map((c) => c * face), i % 2 ? 0.5 : 0.38)
  ctx.field.add(middle[0], y - SAG - 0.4, middle[1], '#ffa552', 20, 10)
}
