import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import * as THREE from 'three'
import { FIGURES } from '../../../src/globe/felt/figures/builds.js'
import { boneMatrix } from '../../../src/people/gear/bone.js'
import { pickLevels } from '../../../src/people/levels.js'
import { REACH } from '../../../src/people/material.js'
import { createMotion } from '../../../src/people/playback.js'
import { readLevels } from '../../../src/globe/felt/figures/load.js'
import { GINGER_REST, MONK_REST, MOUSE_REST, PORCH_REST, SQUIRREL_REST } from '../../../src/globe/path/scenes/bones.js'
import { ANGEL_REST, DEVIL_REST, HOUSE_REST } from '../../../src/globe/places/bones.js'
import { REST } from '../../../src/globe/felt/heroes/Snowman.js'
import { HER, HIM, jointsOf } from '../../../src/globe/felt/heroes/students.js'
import { felt } from './folk.js'

const { characters } = await felt()
/** One of each figure with the clips for which it was modelled. */
const made = Object.entries(FIGURES).map(([name, { clips }]) => characters.find((c) => c.figure === name && c.animations === clips && !c.only))

/** The most triangles of a figure from Blender on the three levels. */
const MOST = [22500, 5300, 1700]
const CUP = 4
const HEROES = { him: jointsOf(HIM), her: jointsOf(HER), snowman: REST, angel: ANGEL_REST, devil: DEVIL_REST, squirrel: SQUIRREL_REST, monk: MONK_REST, ginger: GINGER_REST, mouse: MOUSE_REST, porch: PORCH_REST, leaning: HOUSE_REST }
const file = (name) => new URL(`../../../public/globe/figures/${name}`, import.meta.url)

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

test('every figure stays below the limit of triangles', () => {
  for (const { figure, levels } of made) levels.forEach(({ index }, i) => assert.ok(index.count / 3 <= MOST[i], `${figure}, level ${i}: ${index.count / 3}`))
})

test('those with the same figure and the same clips are drawn together, and the crowd needs few textures of poses', () => {
  for (const a of characters) for (const b of characters) {
    const isSame = a.figure === b.figure && a.animations === b.animations && a.only === b.only
    assert.equal(a.levels === b.levels, isSame, `${a.id} and ${b.id}`)
  }
  assert.ok(new Set(characters.map((c) => c.levels)).size <= 16)
  assert.ok(new Set(characters.map((c) => c.bones)).size <= 8)
})

test('a child is a smaller figure', () => {
  const children = characters.filter((c) => c.age === 'child' && c.figure !== 'helper')
  assert.ok(children.length > 3 && children.every((c) => c.size > 0.6 && c.size < 0.75))
})

test('the best level is only for figures beside the player', () => {
  const people = made.flatMap((character) => [6, 10].map((x) => ({ character, x, y: 0, z: 0 })))
  pickLevels(people, { x: 0, y: 0, z: 0 }, () => true)
  assert.deepEqual(people.map(({ level }) => level), made.flatMap(() => [0, 1]))
})

test('a figure and its picture are below 1 MB', () => {
  for (const id of [...Object.keys(FIGURES), ...Object.keys(HEROES)]) {
    const size = ['.bin.gz', '.webp'].reduce((sum, end) => sum + statSync(file(id + end)).size, 0)
    assert.ok(size < 1e6, `${id}: ${size}`)
  }
})

test('the boots stand on the ground', () => {
  for (const { figure: id, levels } of made) for (const { attributes: { position } } of levels) {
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
      assert.ok(most < 0.25, `${character.figure} ${clip}: ${most.toFixed(2)} m longer`)
    }
  }
})

test('each bone of the figures outside the crowd moves something near it', () => {
  for (const [id, places] of Object.entries(HEROES)) {
    const names = Object.keys(places)
    const zipped = gunzipSync(readFileSync(file(`${id}.bin.gz`)))
    const levels = readLevels(zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength))
    levels.forEach(({ index }, i) => assert.ok(index.count / 3 <= MOST[i], `${id}, level ${i}: ${index.count / 3}`))
    const { position, skinIndex, skinWeight } = levels[0].attributes
    const near = names.map(() => Infinity)
    for (let i = 0; i < position.count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(position, i).multiplyScalar(REACH)
      for (let k = 0; k < 4; k++) if (skinWeight.getComponent(i, k) > 0.3) near[skinIndex.getComponent(i, k)] = Math.min(near[skinIndex.getComponent(i, k)], p.distanceTo(places[names[skinIndex.getComponent(i, k)]]))
    }
    names.forEach((name, k) => assert.ok(near[k] < 0.4, `${id} ${name}: ${near[k]}`))
  }
})
