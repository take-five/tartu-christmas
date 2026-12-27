import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ALWAYS, Snow } from '../../../src/globe/later/Snow.js'
import { GLASS, groundAt } from '../../../src/globe/later/layout.js'

const COUNT = 2000
const run = (snow, seconds) => { for (let k = 0; k < seconds * 30; k++) snow.update(1 / 30) }
const inAir = (snow) => Array.from({ length: snow.count }, (_, i) => [...snow.position.slice(i * 3, i * 3 + 3)]).filter(([x, y, z]) => y >= groundAt(x, z) - 0.01)

test('before a shake only the light snow falls', () => {
  const snow = new Snow(COUNT)
  run(snow, 20)
  assert.equal(snow.flying, 0)
  assert.equal(snow.drawn, ALWAYS)
  assert.equal(inAir(snow).length, ALWAYS)
})

test('a shake lifts all snow, and it stays inside the glass', () => {
  const snow = new Snow(COUNT)
  snow.shake()
  assert.equal(snow.drawn, COUNT)
  assert.equal(inAir(snow).length, COUNT)
  for (let second = 0; second < 8; second++) {
    run(snow, 1)
    for (const [x, y, z] of inAir(snow)) assert.ok(Math.hypot(x, y - GLASS.y, z) <= GLASS.radius, `a flake at ${x}, ${y}, ${z}`)
  }
  assert.ok(snow.flying > (COUNT - ALWAYS) / 2, 'most of it is still in the air')
})

test('the snow settles slowly, also after a second shake in the storm', () => {
  const snow = new Snow(COUNT)
  snow.shake()
  run(snow, 5)
  snow.shake()
  assert.equal(snow.flying, COUNT - ALWAYS)
  run(snow, 100)
  assert.equal(snow.flying, 0)
  assert.equal(snow.drawn, ALWAYS)
  assert.ok(snow.whirl < 0.001)
})
