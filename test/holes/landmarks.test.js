import test from 'node:test'
import assert from 'node:assert/strict'
import { modelOf } from '../../src/statues/model.js'
import { createContext } from '../../src/tiles/buildTile.js'
import { loadCity } from '../centre.js'
import { LIMIT, holesOf, worst } from '../support/holes.js'

const city = loadCity()
// The soil lies on the tunnels of the car parks. `ground` would be the floor of the tunnel there.
const { surface, level } = city.terrain
const soil = (x, z) => Math.max(level, surface(x, z))

for (const near of [true, false]) {
  test(`no landmark has a hole, and a ruin or a bridge shows no back of a wall, ${near ? 'near' : 'far'}`, () => {
    const open = city.landmarks.filter((l) => !l.outside).flatMap(({ module, ...item }) => {
      const ctx = Object.assign(createContext(), { modelOf })
      module.build(ctx, { ...item, far: !near })
      const size = worst(holesOf(ctx.builders, { ground: soil }))
      return size > LIMIT ? [`${item.id}: ${size.toFixed(1)} m²`] : []
    })
    assert.deepEqual(open, [])
  })
}
