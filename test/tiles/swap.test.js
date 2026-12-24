import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Tiles } from '../../src/tiles/Tiles.js'
import { createCard } from './card.js'

// Node has no worker of this kind. The test gives the answers of the worker itself.
globalThis.Worker = class {
  postMessage() {}
}

const wall = (metres) => ({ arrays: { position: new Float32Array(3000).fill(metres), index: new Uint32Array(1000) }, sphere: [0, 0, 0, metres] })
const colliders = [{ x: 60, z: 60, r: 1 }]
const nothing = () => {}

function createTiles() {
  const card = createCard()
  const placed = []
  const scene = new THREE.Scene()
  const tiles = new Tiles({
    gl: card, scene, slice: 4000, materials: { walls: new THREE.MeshBasicMaterial() }, shadow: { redraw: nothing },
    field: { addLights: () => placed.push('lights'), removeLights: nothing }, trees: { add: () => placed.push('trees'), remove: nothing },
  })
  tiles.wanted = [{ key: '0,0', tx: 0, tz: 0, near: true }]
  const receive = (near, metres) => {
    tiles.wanted = [{ key: '0,0', tx: 0, tz: 0, near }]
    tiles.waiting = { key: '0,0', tx: 0, tz: 0, near, job: tiles.job }
    tiles.receive({ job: tiles.job, parts: { walls: wall(metres) }, lights: [], trees: [], colliders })
  }
  const drawn = () => scene.children.map((mesh) => mesh.geometry.boundingSphere.radius)
  return { tiles, card, placed, receive, drawn }
}

test('the walls of before stay in the picture until the new ones are complete, and leave nothing on the card', () => {
  const { tiles, card, placed, receive, drawn } = createTiles()
  receive(false, 1)
  assert.equal(tiles.isOpen(60, 60), true)
  assert.deepEqual(tiles.collidersAround(60, 60), colliders)
  while (tiles.swaps.length) tiles.swapOne()
  assert.deepEqual([placed, drawn(), card.live.size], [['lights', 'trees'], [1], 2])

  receive(true, 2)
  let pictures = 0
  while (tiles.swaps.length) {
    assert.deepEqual(drawn(), [1])
    card.sent = 0
    tiles.swapOne()
    assert.ok(card.sent <= 4000)
    pictures++
  }
  assert.ok(pictures >= 4, `${pictures}`)
  assert.deepEqual([placed, drawn(), card.live.size], [['lights', 'trees'], [2], 2])
})

test('a tile that goes away while its walls arrive leaves nothing on the card', () => {
  const { tiles, card, receive, drawn } = createTiles()
  receive(true, 1)
  for (let i = 0; i < 3; i++) tiles.swapOne()
  assert.ok(card.live.size > 0)
  tiles.unload('0,0')
  assert.deepEqual([tiles.swaps, drawn(), card.live.size, tiles.isOpen(60, 60)], [[], [], 0, false])
})
