import test from 'node:test'
import assert from 'node:assert/strict'
import { buildTile } from '../../src/tiles/buildTile.js'
import { tileOf } from '../../src/tiles/grid.js'
import { WINDOWS } from '../../src/windowCat/windows.js'
import { loadCity } from '../centre.js'

const city = loadCity()
const EYE = 1.68

/** The middle and the size of each pane of glass near a place. */
function glassNear([x, y, z], { position, win }) {
  const found = []
  for (let i = 0; i < position.length / 3; i += 4) {
    const at = [0, 1, 2].map((k) => [0, 1, 2, 3].reduce((sum, c) => sum + position[(i + c) * 3 + k], 0) / 4)
    if (Math.hypot(at[0] - x, at[1] - y, at[2] - z) < 0.6) found.push({ at, size: [...win.slice(i * 4, i * 4 + 2)] })
  }
  return found
}

for (const { house, at, out, size, cat, candles } of WINDOWS) {
  test(`${house} has the window of the cat, near and far`, () => {
    for (const near of [true, false]) {
      const { window } = buildTile(...tileOf(at[0], at[2]), near, city).parts
      const [glass, ...others] = glassNear(at, window.arrays)
      assert.equal(others.length, 0)
      at.forEach((v, i) => assert.ok(Math.abs(v - glass.at[i]) < 0.02, `the glass is at ${glass.at}`))
      size.forEach((v, i) => assert.ok(Math.abs(v - glass.size[i]) < 0.02, `the glass has the size ${glass.size}`))
    }
  })

  test(`a walker sees the cat in ${house}`, () => {
    const [x, z] = [at[0] + out[0] * 3, at[2] + out[1] * 3]
    const board = at[1] - size[1] / 2 - city.terrain.ground(x, z)
    assert.ok(board > 0.8 && board < EYE + 0.1, `the board is ${board} m above the street`)
    assert.ok(!city.terrain.water(x, z))
  })

  test(`cat and candles have room in ${house}`, () => {
    for (const [x] of candles) {
      assert.ok(Math.abs(x) < size[0] / 2 - 0.045)
      assert.ok(Math.abs(x - cat) > 0.16)
    }
  })
}

