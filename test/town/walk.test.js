import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { inside } from '../../src/geo/polygon.js'
import { index, loadTown } from './town.js'

globalThis.addEventListener ??= () => {}
globalThis.document ??= { addEventListener() {} }
const { Walker } = await import('../../src/player/Walker.js')
const city = loadTown([0, 0], [1, 0], [0, 1], [1, 1])

function fly(from, [dx, dz], seconds) {
  let warned = 0
  const world = { city, isOpen: () => true, collidersAround: () => [] }
  const w = new Walker(new THREE.PerspectiveCamera(), { addEventListener() {} }, world)
  w.show({ from: [from[0], 60, from[1]], to: [from[0] + dx, 60, from[1] + dz] })
  w.free = true
  w.held.add('KeyW').add('ShiftLeft')
  for (let t = 0; t < seconds * 60; t++) {
    w.update(1 / 60)
    if (w.atEdge) warned++
  }
  return { w, warned }
}

test('the player flies out of the centre into the town', () => {
  const { w, warned } = fly([500, 400], [1, 0], 30)
  assert.ok(w.x > 1000, `${w.x}`)
  assert.equal(warned, 0)
  assert.equal(inside(city.centreArea, w.x, w.z), false)
})

test('the new border stops the player with the message', () => {
  const far = index.area.reduce((best, p) => (p[0] > best[0] ? p : best))
  const { w, warned } = fly([far[0] - 60, far[1]], [1, 0], 20)
  assert.ok(inside(city.area, w.x, w.z))
  assert.ok(warned > 0)
})

test('each view outside the centre puts the player on open ground', async () => {
  const { VIEWS } = await import('../../src/views.js')
  const chunks = (x, z) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((k) => [Math.floor(x / 768) + i, Math.floor(z / 768) + k]))
  const outside = VIEWS.filter(({ from: [x, , z] }) => !inside(city.centreArea, x, z))
  assert.deepEqual(outside.map((v) => v.name), ['Kolm Venda', 'Pauluse kirik', 'Peetri kirik', 'Püha Georgi kirik', 'Aleksandri kirik', 'Kirjandusmuuseum', 'KGB cells museum', 'Tamme stadium', 'Physicum', 'Chemicum', 'Karlova manor', 'Karlova school', 'A. Le Coq brewery', 'AHHAA', 'Eesti Rahva Muuseum', 'Raadi manor', 'Raadi gate', 'Song festival stage', 'Lõunakeskus', 'Eeden', 'Aparaaditehas', "McDonald's", 'Railway station', 'Water tower', 'Supilinn', 'Karlova', 'Annelinn'])
  for (const view of outside) {
    const [x, , z] = view.from
    const there = loadTown(...chunks(x, z))
    const w = new Walker(new THREE.PerspectiveCamera(), { addEventListener() {} }, { city: there, isOpen: () => true, collidersAround: () => [] })
    w.show(view)
    assert.equal(w.free, false, view.name)
    assert.ok(Math.abs(w.y - w.floor - 1.68) < 0.3, `${view.name}: eye at ${w.y - w.floor}`)
    assert.deepEqual(w.pushed(x, z), [x, z], view.name)
    w.held.add('KeyS')
    for (let t = 0; t < 90; t++) w.update(1 / 60)
    assert.ok(Math.hypot(w.x - x, w.z - z) > 1.5, view.name)
  }
})
