import test from 'node:test'
import assert from 'node:assert/strict'
import * as playground from '../src/landmarks/playground.js'
import { inside, offset } from '../src/geo/polygon.js'
import { loadCity } from './centre.js'
import { buildSite, checkLandmark, free, siteOf } from './hillSite.js'

const ID = 234992445
const SANDBOX = [-307.8, -73.4]
const at = (far = false) => {
  const { builders, colliders, lights } = buildSite(playground, ID, far)
  const { ground } = siteOf(ID)
  return { builders, lights, open: (x, z) => free(colliders, x, z, ground(x, z)) }
}

// One of the three lamps stands on the edge of the area.
test('the playground stays inside its area', () => {
  checkLandmark(playground, ID, { tolerance: 2, height: [5, 8], near: 5000, far: 1500 })
})

test('the equipment stands where the aerial photo shows it', () => {
  for (const far of [false, true]) {
    const { open } = at(far)
    for (const [name, x, z] of [
      ['small slide', -305.1, -81.9], ['red slide', -300.3, -80.1], ['round swing', -292.7, -85.4], ['merry-go-round', -303.1, -64.7],
      ['yellow swing', -308.5, -61], ['noughts and crosses', -308.8, -79.1], ['orange panel', -311.6, -81], ['log', -314.3, -78.2],
      ['spring rider', -311.4, -72.8], ['yellow bug', -302.8, -71.2], ['bench', -314.3, -73.5], ['lamp', -301.4, -54.3],
    ]) assert.ok(!open(x, z), `${name} stops the player`)
  }
})

test('a player can walk between the equipment and not through the sandbox boards', () => {
  const { open } = at()
  const walk = [[-316.5, -80], [-313, -79.4], [-310.4, -78], [-308.5, -77.5], [-306.5, -78.2], [-303, -76.5], [-303, -73.5], [-298, -70], [-298, -64], [-303, -60], [-307, -67.6], [-309.9, -69.6], [-310.35, -72.6], [-311.7, -75.2], [-313.5, -79.6]]
  walk.slice(1).forEach(([x, z], k) => {
    const [px, pz] = walk[k]
    for (let i = 0; i <= 20; i++) {
      const [mx, mz] = [px + ((x - px) * i) / 20, pz + ((z - pz) * i) / 20]
      assert.ok(open(mx, mz), `the way is blocked at ${mx.toFixed(1)}, ${mz.toFixed(1)}`)
    }
  })
  assert.ok(open(...SANDBOX), 'the sandbox is empty')
  let blocked = 0
  for (let x = SANDBOX[0]; x > -314; x -= 0.1) blocked += open(x, SANDBOX[1]) ? 0 : 1
  assert.ok(blocked > 0, 'the sandbox edge stops the player')
})

test('three lamps with four globes light the playground', () => {
  assert.equal(at().lights.length, 3)
})

test('the map has no benches or lamps that the playground draws a second time', () => {
  const { ring } = siteOf(ID)
  const area = offset(ring, 1)
  const city = loadCity()
  assert.deepEqual([...city.benches, ...city.lamps].filter(({ x, z }) => inside(area, x, z)), [])
})
