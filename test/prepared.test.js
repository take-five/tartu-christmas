import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { drawAll } from '../src/render/loading.js'

/** Lists what a renderer would draw. It calls the scene first, as three.js does. */
function drawn(scene) {
  const names = []
  scene.onBeforeRender()
  scene.traverseVisible((o) => { if (o.isMesh && !o.frustumCulled && o.count !== 0) names.push(o.name) })
  return names.join('')
}

test('everything is drawn once, also what is hidden or outside the picture, and then all is as before', () => {
  const scene = new THREE.Scene()
  const mesh = (name) => Object.assign(new THREE.Mesh(), { name })
  const hidden = new THREE.Group().add(mesh('b'))
  hidden.visible = false
  const nobody = Object.assign(new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(), 4), { name: 'c', count: 0 })
  const sky = Object.assign(mesh('d'), { frustumCulled: false })
  scene.add(mesh('a'), hidden, nobody, sky)
  const { onBeforeRender } = scene
  let seen = null
  // The page chooses what is visible in each frame, just before it draws.
  drawAll(scene, () => {
    nobody.visible = false
    seen = drawn(scene)
  })
  assert.equal(seen, 'abcd')
  assert.equal(scene.onBeforeRender, onBeforeRender)
  assert.deepEqual([hidden.visible, nobody.visible, nobody.count, scene.children[0].frustumCulled, sky.frustumCulled], [false, false, 0, true, false])
})
