import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import * as THREE from 'three'
import { readAnimal } from '../../../src/fourLegs/model.js'
import { plump } from '../../../src/globe/felt/livestock.js'

const horse = () => {
  const bytes = gunzipSync(readFileSync(new URL('../../../public/horse.bin.gz', import.meta.url)))
  return readAnimal(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length))
}

test('a horse of felt has thicker legs and the same height at its feet and its back', () => {
  const { bones, levels: { near } } = horse()
  const old = near.attributes.position.clone()
  plump(near, bones, { cannon: 1.75, head: 1.2 })
  const now = near.attributes.position
  const cannon = bones.findIndex(({ name }) => name === 'cannonL')
  const box = (p, bone) => {
    const out = new THREE.Box3()
    for (let i = 0; i < p.count; i++) if (near.attributes.skinIndex.getX(i) === bone && near.attributes.skinWeight.getX(i) > 0.99) out.expandByPoint(new THREE.Vector3().fromBufferAttribute(p, i))
    return out.getSize(new THREE.Vector3())
  }
  const [thin, thick] = [box(old, cannon), box(now, cannon)]
  assert.ok(thick.x > thin.x * 1.5 && Math.abs(thick.y - thin.y) < 0.04)
  const pelvis = bones.findIndex(({ name }) => name === 'pelvis')
  assert.deepEqual(box(now, pelvis), box(old, pelvis))
})
