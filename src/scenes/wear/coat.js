import * as THREE from 'three'
import { filled, girth, smooth } from './Wearer.js'

const isTorso = (b) => b.part === 'coat' && !b.isArm

/** The lower edge of the coat of a character. */
export const coatHem = (wearer) => Math.min(...wearer.body.filter(isTorso).map(({ p }) => p.y))

/** The ring around the coat between two heights. */
export function coatRing(wearer, low, high, more = 0) {
  return smooth(girth(wearer.body.filter((b) => isTorso(b) && b.p.y > low && b.p.y < high).map(({ p }) => p), {}, 32), 2).map((r) => r + more)
}

/**
 * Returns a function that gives the outer edge of the coat, and of a scarf that hangs over it, at a height: the distance from the
 * axis of the person in `count` directions. Below the coat all numbers are 0. `detail` chooses the triangles, see Wearer.
 * The rows of a sheet ask for the same height many times, and each ring goes through all triangles, so the rings are kept.
 */
export function coatOutline(wearer, { count = 32, ...detail } = {}) {
  const faces = wearer.faces(['coat', 'scarf'], detail).filter((corners) => corners.every((b) => !b.isArm)).map((corners) => corners.map(({ p }) => p))
  const rings = new Map()
  const ringAt = (y) => {
    const radii = new Float32Array(count)
    for (const corners of faces) {
      if (corners.every((p) => p.y > y) || corners.every((p) => p.y <= y)) continue
      const [a, b] = corners.flatMap((p, k) => {
        const q = corners[(k + 1) % 3]
        return p.y > y !== q.y > y ? [new THREE.Vector3().lerpVectors(p, q, (y - p.y) / (q.y - p.y))] : []
      })
      for (let k = 0; k < count; k++) {
        const angle = (k / count) * Math.PI * 2
        const [dx, dz] = [Math.sin(angle), Math.cos(angle)]
        const [sideA, sideB] = [a.x * dz - a.z * dx, b.x * dz - b.z * dx]
        if (sideA > 0 === sideB > 0) continue
        const share = sideA / (sideA - sideB)
        radii[k] = Math.max(radii[k], (a.x + (b.x - a.x) * share) * dx + (a.z + (b.z - a.z) * share) * dz)
      }
    }
    return filled(radii)
  }
  return (y) => {
    if (!rings.has(y)) rings.set(y, ringAt(y))
    return rings.get(y)
  }
}
