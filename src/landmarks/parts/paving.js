import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { clipHalfPlane } from '../../geo/polygon.js'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'

const BRICKS = { colour: rgb('#c97b60'), surface: surfaceValue(SURFACE.brick, 0.6) }
const LIFT = 0.04
/** Distance between the points of the ground mesh. */
const GRID = 2

/** The height of the ground mesh, which cuts each square of its grid into two flat triangles. `half` is 0 or 1, the triangle. */
function meshHeight(ground, x0, z0, half) {
  const [a, b, c, d] = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, k]) => ground(x0 + i * GRID, z0 + k * GRID))
  return (x, z) => {
    const [u, v] = [(x - x0) / GRID, (z - z0) / GRID]
    return half ? d + (c - d) * (1 - u) + (b - d) * (1 - v) : a + (b - a) * u + (c - a) * v
  }
}

/** Paving that follows the ground inside an outline. `look` is a colour and a surface. Small cells keep the ground from showing through, and `steep` cuts them like the ground mesh, for ground with steep edges. */
export function paving(ctx, ring, ground, look = BRICKS, { cell = 6, steep = false } = {}) {
  if (steep) cell = GRID
  ctx.plaster.surface = look.surface
  for (const corners of THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(...p)), [])) {
    const triangle = corners.map((i) => ring[i])
    const cells = (axis) => {
      const all = triangle.map((p) => p[axis])
      return [Math.floor(Math.min(...all) / cell), Math.ceil(Math.max(...all) / cell)]
    }
    const [[x0, x1], [z0, z1]] = [cells(0), cells(1)]
    for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
      const planes = [[-1, 0, -x * cell], [1, 0, (x + 1) * cell], [0, -1, -z * cell], [0, 1, (z + 1) * cell]]
      const piece = planes.reduce((points, plane) => (points.length ? clipHalfPlane(points, ...plane) : points), triangle)
      if (!piece.length) continue
      if (!steep) {
        ctx.plaster.poly(piece.map(([a, b]) => [a, ground(a, b) + LIFT, b]), [0, 1, 0], look.colour)
        continue
      }
      const [left, back] = [x * cell, z * cell]
      for (const half of [0, 1]) {
        const sign = half ? -1 : 1
        const part = clipHalfPlane(piece, sign, sign, sign * (left + back + cell))
        const height = meshHeight(ground, left, back, half)
        if (part.length) ctx.plaster.poly(part.map(([a, b]) => [a, height(a, b) + LIFT, b]), [0, 1, 0], look.colour)
      }
    }
  }
}
