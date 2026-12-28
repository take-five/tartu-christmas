import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { FarParts } from '../../src/globe/FarParts.js'
import { packed } from '../../src/tiles/pack.js'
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
  const receive = (near, metres, figures) => {
    tiles.wanted = [{ key: '0,0', tx: 0, tz: 0, near }]
    tiles.waiting = { key: '0,0', tx: 0, tz: 0, near, job: tiles.job }
    tiles.receive({ job: tiles.job, parts: { walls: wall(metres) }, lights: [], trees: [], colliders, figures })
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

test('the near form of a closed door has more parts than the far one, and all of them go away with the door', () => {
  const { tiles, receive } = createTiles()
  const door = (...span) => ({ room: 'cafe', matrix: [1, 2, 3], spans: { walls: span } })
  const statue = (...span) => ({ name: 'poet', matrix: [4, 5, 6], spans: { walls: span } })
  const groups = () => tiles.tiles.get('0,0').meshes.get('walls').geometry.groups.map(({ start, count }) => [start, count])
  const settle = () => { while (tiles.swaps.length) tiles.swapOne() }
  receive(false, 1, [door(900, 30), statue(930, 70)])
  settle()
  const [front] = tiles.roomFronts()
  front.detailed = true
  tiles.figuresChanged(front)
  assert.deepEqual(groups(), [[0, 900], [930, 70]])

  receive(true, 2, [door(600, 100), door(700, 100), statue(800, 200)])
  settle()
  assert.deepEqual(groups(), [[0, 600], [800, 200]])
  assert.deepEqual(tiles.roomFronts(), [front])
  front.detailed = false
  tiles.figuresChanged(front)
  assert.deepEqual(groups(), [])
})

test('the lights and the windows of distant tiles are two things in the scene, and those of a near tile are not in them', () => {
  const card = createCard()
  const scene = new THREE.Scene()
  const tiles = new Tiles({ gl: card, scene, farParts: new FarParts(), materials: { bulbs: new THREE.PointsMaterial(), window: new THREE.MeshBasicMaterial() }, shadow: { redraw: nothing }, field: { addLights: nothing, removeLights: nothing }, trees: { add: nothing, remove: nothing } })
  const [bulbs, windows] = scene.children
  const corners = (count) => ({ position: new Float32Array(count * 3), color: new Float32Array(count * 3).fill(3) })
  const give = (tx, near, count) => {
    const key = `${tx},0`
    tiles.wanted = [{ key, tx, tz: 0, near }]
    tiles.waiting = { key, tx, tz: 0, near, job: tiles.job }
    const parts = count ? { bulbs: packed('bulbs', { ...corners(count), shape: new Float32Array(count * 2) }), window: packed('window', { ...corners(count), normal: new Float32Array(count * 3).fill(-1), index: Uint32Array.from({ length: count }, (_, i) => i) }) } : {}
    tiles.receive({ job: tiles.job, parts: Object.fromEntries(Object.entries(parts).map(([name, arrays]) => [name, { arrays, sphere: [0, 0, 0, 1] }])), lights: [], trees: [], colliders })
    while (tiles.swaps.length) tiles.swapOne()
    for (let k = 0; k < 2; k++) tiles.swapOne()
    return [scene.children.length, bulbs.geometry.attributes.position?.count, windows.geometry.index?.count]
  }
  assert.deepEqual([give(0, false, 10), give(1, false, 5)], [[2, 10, 10], [2, 15, 15]])
  const { index, attributes: { color, normal } } = windows.geometry
  assert.deepEqual([index.getX(14), color.itemSize, color.getY(14), normal.getZ(14)], [14, 3, 3, -1])
  assert.deepEqual(give(1, true, 8), [4, 10, 10], 'a near tile has its own')
  assert.deepEqual(give(1, false, 5), [2, 15, 15])
  assert.deepEqual(give(1, false, 0), [2, 10, 10], 'the new build has none')
  tiles.unload('0,0')
  for (let k = 0; k < 2; k++) tiles.swapOne()
  assert.deepEqual([bulbs.visible, windows.visible], [false, false])
})
