import test from 'node:test'
import assert from 'node:assert/strict'
import { ids } from '../src/city/townHall.js'
import { wallOf } from '../src/city/facade.js'
import { Cast } from '../src/people/cast.js'
import { Crowd } from '../src/people/crowd.js'
import { rng } from '../src/random.js'
import { loadCity } from './centre.js'
import { known } from './scenes/characters.js'
import { squareColliders } from './support/square.js'
import { go, walkerIn } from './support/walk.js'

for (const c of known.values()) for (const clip of Object.values(c.clips)) Object.assign(clip, { row: 0, frames: 30 })
const city = loadCity()
const { ring } = city.landmarks.find((site) => site.module.ids === ids)
const front = ring.map((_, i) => wallOf(ring, i)).filter((w) => w.length > 25).sort((a, b) => b.n[0] - a.n[0])[0]
const at = (side, out) => {
  const [x, , z] = front.at(front.length / 2 + side, 0, out)
  return [x, z]
}
const walker = walkerIn(city)
const eyes = (player) => player.y

test('the player walks up the steps of the town hall and down again, but not through the door', () => {
  for (const start of [at(0, 5), at(-5, 1), at(5, 1)]) {
    const player = walker(...start)
    const low = eyes(player)
    assert.ok(go(player, ...at(0, 0.9), 15))
    player.held.clear()
    for (let k = 0; k < 120; k++) player.update(1 / 60)
    assert.ok(eyes(player) - low > 0.75, `${eyes(player) - low} m up`)
    assert.ok(!go(player, ...at(0, -2), 3))
    assert.ok(go(player, ...start, 15))
  }
})

test('the player does not walk through a flagpole or a large lamp', () => {
  for (const [side, out] of [[6.85, 5], [-6.85, 5], [17.35, 5.1]]) {
    const player = walker(...at(side, out + 1.5))
    const [x, z] = at(side, out)
    player.yaw = Math.atan2(player.x - x, player.z - z)
    player.held.add('KeyW')
    for (let k = 0; k < 240; k++) {
      player.update(1 / 60)
      assert.ok(Math.hypot(player.x - x, player.z - z) > 0.3)
    }
  }
})

test('the visitors of the square walk around the flagpoles and lamps', () => {
  const { colliders, vendors, ice } = squareColliders(city)
  const crowd = new Crowd({ vendors, colliders, ground: city.terrain.ground, walk: city.terrain.walk, ice }, new Cast([...known.values()], rng(7)))
  const walkers = crowd.people.filter(({ kind }) => kind === 'walk')
  let near = 0
  for (let t = 0; t < 120; t += 0.1) {
    crowd.update(t, 0.1, { x: 1e5, z: 1e5 }, [])
    for (const p of walkers) for (const c of city.obstacles) {
      const away = Math.hypot(p.x - c.x, p.z - c.z) - c.r
      assert.ok(away > 0.2, `${away} m from the thing at ${c.x}, ${c.z}`)
      if (away < 3) near++
    }
  }
  assert.equal(city.obstacles.length, 10)
  assert.ok(near > 0, 'nobody came close, so the test shows nothing')
})
