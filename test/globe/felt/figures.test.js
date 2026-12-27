import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { FIGURES } from '../../../src/globe/felt/figures/builds.js'
import { boneMatrix } from '../../../src/people/gear/bone.js'
import { pickLevels } from '../../../src/people/levels.js'
import { REACH } from '../../../src/people/material.js'
import { createMotion } from '../../../src/people/playback.js'
import { felt } from './folk.js'

const { characters } = await felt()
const made = characters.filter(({ id }) => FIGURES[id])

/** The most triangles of a figure from Blender on the three levels. */
const MOST = [20500, 4700, 1500]
const CUP = 4

/** The places of the points of a level while the figure plays a clip. */
function posed(character, level, clip, t) {
  const { position, skinIndex, skinWeight } = character.levels[level].attributes
  const motion = createMotion(clip, t * character.clips[clip].duration)
  const bones = character.skeleton.names.map((_, k) => boneMatrix({ character, motion }, k))
  return Array.from({ length: position.count }, (_, i) => {
    const p = new THREE.Vector3().fromBufferAttribute(position, i).multiplyScalar(REACH)
    const out = new THREE.Vector3()
    for (let k = 0; k < 4; k++) out.addScaledVector(p.clone().applyMatrix4(bones[skinIndex.getComponent(i, k)]), skinWeight.getComponent(i, k))
    return out
  })
}

test('the four figures come from Blender and stay below the limit of triangles', () => {
  assert.deepEqual(made.map(({ id }) => id).sort(), Object.keys(FIGURES).sort())
  for (const { id, levels } of made) {
    assert.ok(levels[0].attributes.ink.itemSize === 4 && levels[0].attributes.uv, `${id} was sewn by code`)
    levels.forEach(({ index }, i) => assert.ok(index.count / 3 <= MOST[i], `${id}, level ${i}: ${index.count / 3}`))
  }
})

test('the best level is only for figures beside the player', () => {
  const people = made.flatMap((character) => [6, 10].map((x) => ({ character, x, y: 0, z: 0 })))
  pickLevels(people, { x: 0, y: 0, z: 0 }, () => true)
  assert.deepEqual(people.map(({ level }) => level), made.flatMap(() => [0, 1]))
})

test('a figure and its pictures are below 1 MB', () => {
  for (const id of Object.keys(FIGURES)) {
    const size = ['.bin.gz', '.webp', '-relief.webp'].reduce((sum, end) => sum + statSync(new URL(`../../../public/globe/figures/${id}${end}`, import.meta.url)).size, 0)
    assert.ok(size < 1e6, `${id}: ${size}`)
  }
})

test('the boots stand on the ground', () => {
  for (const { id, levels } of made) for (const { attributes: { position } } of levels) {
    const low = Math.min(...Array.from({ length: position.count }, (_, i) => position.getY(i) * REACH))
    assert.ok(low > -0.03 && low < 0.03, `${id}: ${low}`)
  }
})

test('no triangle is torn when a figure walks or sits', () => {
  for (const character of made) {
    const { index, attributes: { ink, position } } = character.levels[1]
    const rest = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i).multiplyScalar(REACH))
    const clips = Object.keys(character.clips).filter((name) => /^(walk_a|sit|skate)/.test(name)).slice(0, 4)
    assert.ok(clips.length > 0)
    for (const clip of clips) {
      const points = posed(character, 1, clip, 0.3)
      let most = 0
      for (let i = 0; i < index.count; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => index.getX(i + k))
        if (Math.floor(ink.getW(a) / CUP) % 2) continue
        for (const [p, q] of [[a, b], [b, c]]) most = Math.max(most, points[p].distanceTo(points[q]) - rest[p].distanceTo(rest[q]))
      }
      assert.ok(most < 0.25, `${character.id} ${clip}: ${most.toFixed(2)} m longer`)
    }
  }
})
