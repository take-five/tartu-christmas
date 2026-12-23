import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { clipHalfPlane } from '../../geo/polygon.js'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'

const BRICKS = rgb('#c97b60')
const CELL = 6
const LIFT = 0.04

/** Red brick paving that follows the ground inside an outline. */
export function yard(ctx, ring, ground) {
  ctx.plaster.surface = surfaceValue(SURFACE.brick, 0.6)
  for (const corners of THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(...p)), [])) {
    const triangle = corners.map((i) => ring[i])
    const cells = (axis) => {
      const all = triangle.map((p) => p[axis])
      return [Math.floor(Math.min(...all) / CELL), Math.ceil(Math.max(...all) / CELL)]
    }
    const [[x0, x1], [z0, z1]] = [cells(0), cells(1)]
    for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
      const planes = [[-1, 0, -x * CELL], [1, 0, (x + 1) * CELL], [0, -1, -z * CELL], [0, 1, (z + 1) * CELL]]
      const piece = planes.reduce((points, plane) => (points.length ? clipHalfPlane(points, ...plane) : points), triangle)
      if (piece.length) ctx.plaster.poly(piece.map(([a, b]) => [a, ground(a, b) + LIFT, b]), [0, 1, 0], BRICKS)
    }
  }
}
