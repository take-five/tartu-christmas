import test from 'node:test'
import assert from 'node:assert/strict'
import { ROOMS } from '../../src/rooms/list.js'
import { hallParts } from '../../src/rooms/mall/hall.js'
import { hallField, lightAt } from '../../src/rooms/mall/light.js'

const MALLS = ROOMS.filter(({ hall }) => hall)
const MB = 1e6

for (const room of MALLS) test(`${room.name}: the hall is one mesh of solid things, one of glass and one of goods, and is small in memory`, async () => {
  const parts = await hallParts(room, 0)
  let bytes = 0
  for (const builder of Object.values(parts)) {
    assert.ok(builder.index.length > 0)
    assert.ok([...builder.position, ...builder.normal].every(Number.isFinite))
    for (const array of Object.values(builder.arrays())) bytes += array.byteLength
  }
  assert.ok(bytes < 20 * MB, `${bytes / MB} MB`)
  for (let i = 1; i < parts.solid.position.length; i += 3) assert.ok(parts.solid.position[i] > -0.8 && parts.solid.position[i] <= room.hall.top + 0.01)
})

test('the light of a hall is brighter below a lamp', () => {
  const lamp = { x: 0, y: 3, z: 0, reach: 9, colour: [1, 1, 1] }
  const [below, away, outside] = [[0, 1, 0], [5, 1, 0], [20, 1, 0]].map((at) => lightAt([lamp], at))
  assert.ok(below[0][0] > away[0][0] && away[0][0] > 0)
  assert.ok(below[1][1] > 0.9)
  assert.deepEqual(lightAt([lamp], [0, 5, 0])[0], [0, 0, 0])
  assert.deepEqual(outside, [[0, 0, 0], [0, 0, 0]])
})

for (const room of MALLS) test(`${room.name}: the grid of the light is small`, async () => {
  const { uniforms } = await hallField({ uniforms: {} }, room, 0)
  assert.ok(uniforms.hallColour.value.image.data.byteLength * 2 < 1.5 * MB)
  assert.ok(uniforms.hallColour.value.image.data.some((v) => v > 0))
})
