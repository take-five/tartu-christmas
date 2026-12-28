import test from 'node:test'
import assert from 'node:assert/strict'
import { WayScene } from '../../../src/globe/path/scenes/WayScene.js'

const world = { city: { terrain: { walk: () => 0 } }, people: () => null }

test('the cover waits for the models of a scene, and a scene that hides puts its things away', async () => {
  const done = []
  const ready = new Promise((resolve) => setTimeout(() => resolve(done.push('model')), 5))
  const scene = new WayScene(world, {}, { at: [0, 0], sight: 10, cast: [], prepare: () => ({ ready, rest: () => done.push('rest') }) })
  await scene.prepare()
  done.push('open')
  scene.hide()
  assert.deepEqual(done, ['model', 'open', 'rest'])
})
