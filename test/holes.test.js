import test from 'node:test'
import assert from 'node:assert/strict'
import { addBuilding } from '../src/city/building.js'
import { MeshBuilder } from '../src/geo/MeshBuilder.js'
import { modelOf } from '../src/statues/model.js'
import { createContext } from '../src/tiles/buildTile.js'
import { loadCity } from './centre.js'
import { holesOf, worst } from './support/holes.js'

const city = loadCity()
// Square metres in one view. Smaller ones are the open ends of mouldings and roof edges, where the next house stands.
const LIMIT = 1.2
// The soil lies on the tunnels of the car parks. `ground` would be the floor of the tunnel there.
const { surface, level } = city.terrain
const soil = (x, z) => Math.max(level, surface(x, z))

const box = (skip) => {
  const plaster = new MeshBuilder()
  const [a, b] = [0, 8]
  const sides = [[[a, a], [b, a], [0, -1]], [[b, a], [b, b], [1, 0]], [[b, b], [a, b], [0, 1]], [[a, b], [a, a], [-1, 0]]]
  sides.forEach(([p, q, n], i) => i !== skip && plaster.poly([[p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], 5, q[1]], [p[0], 5, p[1]]], [n[0], 0, n[1]], [1, 1, 1]))
  plaster.poly([[a, 5, a], [b, 5, a], [b, 5, b], [a, 5, b]], [0, 1, 0], [1, 1, 1])
  return { plaster }
}

test('the hole finder sees a missing wall and accepts a closed box', () => {
  assert.deepEqual(holesOf(box()), [])
  for (const side of [0, 1, 2, 3]) assert.ok(worst(holesOf(box(side))) > 15, `side ${side}`)
})

for (const near of [true, false]) {
  test(`no house has a hole in its walls or roof, ${near ? 'near' : 'far'}`, () => {
    const open = city.buildings.flatMap((b) => {
      const ctx = createContext()
      addBuilding(ctx, b, { ...city.around(b.ring), near })
      const size = worst(holesOf(ctx.builders))
      return size > LIMIT ? [`${b.id}: ${size.toFixed(1)} m²`] : []
    })
    assert.deepEqual(open, [])
  })
}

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
