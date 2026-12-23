import { rgb } from '../geo/MeshBuilder.js'
import { offset } from '../geo/polygon.js'

const SNOW = rgb('#c9d2e0')
const SOIL = rgb('#8d8f95')
const HEIGHT = 0.07

/** A flower bed in winter: a low edge of soil with snow on it. */
export function addBed(ctx, ring, ground, near) {
  if (!near) return
  const top = offset(ring, -0.06)
  const [foot, high] = [ring.map(([x, z]) => [x, ground(x, z), z]), top.map(([x, z]) => [x, ground(x, z) + HEIGHT, z])]
  ctx.snow.concave(high, [0, 1, 0], SNOW)
  ring.forEach((_, i) => {
    const j = (i + 1) % ring.length
    const [dx, dz] = [ring[j][0] - ring[i][0], ring[j][1] - ring[i][1]]
    const length = Math.hypot(dx, dz) || 1
    ctx.fabric.poly([foot[i], foot[j], high[j], high[i]], [dz / length, 0, -dx / length], SOIL)
  })
}
