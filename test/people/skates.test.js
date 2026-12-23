import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { BLADE, fitSkates, skateGeometry } from '../../src/people/gear/skates.js'
import { boneMatrix, placeOf } from '../../src/people/gear/bone.js'
import { PARTS, REACH } from '../../src/people/material.js'
import { createMotion } from '../../src/people/playback.js'
import { loadPeople } from '../support/people.js'

const characters = await loadPeople()
const skate = skateGeometry().attributes.position
const corners = Array.from({ length: skate.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(skate, i))
const person = (character, clip, time) => ({ character, motion: createMotion(clip, time), x: 0, y: 0, z: 0, heading: 0, lift: BLADE * 0.9, scale: 0.9, width: 1 })

/** The lowest points of both skates in metres above the ice. */
function lowest(p) {
  const place = placeOf(p, new THREE.Matrix4())
  return fitSkates(p.character).map(({ bone, matrix }) => {
    const at = boneMatrix(p, bone).premultiply(place).multiply(matrix)
    return Math.min(...corners.map((c) => c.clone().applyMatrix4(at).y))
  })
}

test('each model has skates, and the blades stand on the ice and not in it', () => {
  for (const c of characters) for (const clip of ['skate_a', 'skate_b', 'glide', 'cling', 'idle_a', 'talk_a']) {
    for (let t = 0; t < 1; t += 0.05) {
      const feet = lowest(person(c, clip, t * c.clips[clip].duration))
      const low = Math.min(...feet)
      // Recorded people lift a heel a little when they stand.
      assert.ok(low > -0.03 && low < 0.02, `${c.id} ${clip} at ${t.toFixed(2)}: ${(low * 100).toFixed(1)} cm above the ice`)
      if (clip === 'glide') assert.ok(Math.max(...feet) < 0.02, 'both blades glide')
    }
  }
})

test('the boot covers the shoe', () => {
  for (const c of characters) {
    const { position, part } = c.levels[0].attributes
    const fits = fitSkates(c).map(({ matrix }) => matrix.clone().invert())
    let [out, all] = [0, 0]
    for (let i = 0; i < position.count; i++) {
      if (part.getX(i) !== PARTS.indexOf('shoes')) continue
      const p = new THREE.Vector3().fromBufferAttribute(position, i).multiplyScalar(REACH)
      if (p.y > 0.05) continue
      all++
      const q = p.clone().applyMatrix4(fits[p.x > 0 ? 0 : 1])
      if (Math.abs(q.x) > 0.5 || Math.abs(q.z) > 0.5) out++
    }
    assert.ok(all > 20 && out / all < 0.02, `${c.id}: ${out} of ${all} points of the shoes are outside`)
  }
})
