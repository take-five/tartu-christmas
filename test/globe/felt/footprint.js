import * as THREE from 'three'
import { boneMatrix } from '../../../src/people/gear/bone.js'
import { REACH } from '../../../src/people/material.js'
import { createMotion } from '../../../src/people/playback.js'

/** Directions around a figure in which its outline is measured. */
export const SECTORS = 24
const known = new Map()

/** How far a figure of size 1 reaches in each direction below the height of a counter, with its tail and its hands, in metres. Direction 0 is ahead, and the angle grows to its left like a heading. */
export function footprint(character, clip, low = 0.05, high = 1.6) {
  const key = [character.figure, character.id, clip, low, high].join()
  if (known.has(key)) return known.get(key)
  const out = new Array(SECTORS).fill(0)
  const { attributes: { position, skinIndex, skinWeight } } = character.levels[2]
  const { duration } = character.clips[clip]
  const point = new THREE.Vector3()
  for (const t of [0.1, 0.35, 0.6, 0.85]) {
    const bones = character.skeleton.names.map((_, k) => boneMatrix({ character, motion: createMotion(clip, t * duration) }, k))
    for (let i = 0; i < position.count; i++) {
      const rest = new THREE.Vector3().fromBufferAttribute(position, i).multiplyScalar(REACH)
      point.set(0, 0, 0)
      for (let k = 0; k < 4; k++) {
        const w = skinWeight.getComponent(i, k)
        if (w) point.addScaledVector(rest.clone().applyMatrix4(bones[skinIndex.getComponent(i, k)]), w)
      }
      if (point.y < low || point.y > high) continue
      const sector = Math.round((Math.atan2(point.x, point.z) / (Math.PI * 2)) * SECTORS + SECTORS) % SECTORS
      out[sector] = Math.max(out[sector], Math.hypot(point.x, point.z))
    }
  }
  known.set(key, out)
  return out
}
