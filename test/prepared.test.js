import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { drawAll, missingAfter } from '../src/render/loading.js'
import { driver } from './support/driver.js'

const renderer = driver()

/** Lists what a renderer would draw. It calls the scene first, as three.js does. */
function drawn(scene) {
  const names = []
  scene.onBeforeRender()
  scene.traverseVisible((o) => { if (o.isMesh && !o.frustumCulled && o.count !== 0) names.push(o.name) })
  return names.join('')
}

test('everything is drawn once, also what is hidden or outside the picture, and then all is as before', async () => {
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
  await drawAll(renderer, scene, () => {
    nobody.visible = false
    seen = drawn(scene)
  })
  assert.equal(seen, 'abcd')
  assert.equal(scene.onBeforeRender, onBeforeRender)
  assert.deepEqual([hidden.visible, nobody.visible, nobody.count, scene.children[0].frustumCulled, sky.frustumCulled], [false, false, 0, true, false])
})

test('a large scene is drawn in several pictures, and each thing is in one of them', async () => {
  const scene = new THREE.Scene()
  const parent = Object.assign(new THREE.Mesh(), { name: '0 ' })
  scene.add(parent)
  for (let i = 1; i < 200; i++) parent.add(Object.assign(new THREE.Mesh(), { name: `${i} ` }))
  const pictures = []
  await drawAll(renderer, scene, () => {
    scene.onBeforeRender()
    const names = []
    scene.traverseVisible((o) => { if (o.isMesh && o.layers.test(new THREE.Layers())) names.push(o.name) })
    pictures.push(names)
  })
  assert.ok(pictures.length > 1)
  assert.deepEqual(pictures.flat(), parent.children.reduce((all, { name }) => [...all, name], ['0 ']))
  scene.traverse((o) => assert.equal(o.layers.mask, 1))
})

const never = new Promise(() => {})
const after = (ms) => new Promise((done) => setTimeout(done, ms))

test('the start waits for a part that comes late', async () => {
  let hasCome = false
  const late = after(40).then(() => { hasCome = true })
  assert.deepEqual(await missingAfter(after(2000), { carriage: late }), [])
  assert.equal(hasCome, true)
})

test('a part that does not come or fails does not hold the start after the deadline', async (t) => {
  t.mock.method(console, 'warn', () => {})
  const parts = { people: after(1), carriage: never, tractor: Promise.reject(new Error('404')) }
  assert.deepEqual(await missingAfter(after(30), parts), ['carriage', 'tractor'])
})
