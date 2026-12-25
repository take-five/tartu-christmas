import test from 'node:test'
import assert from 'node:assert/strict'
import { ROOMS } from '../../src/rooms/list.js'
import { hallParts } from '../../src/rooms/mall/hall.js'
import { hallField, lightAt } from '../../src/rooms/mall/light.js'
import { turned } from '../../src/rooms/mall/storeys.js'

const MALLS = ROOMS.filter(({ hall }) => hall)
const MB = 1e6

for (const room of MALLS) test(`${room.name}: each storey of the hall has its own meshes, and all are small in memory`, async () => {
  const parts = await hallParts(room, 0)
  const last = room.hall.storeys.length - 1
  const { lowest } = room
  room.hall.storeys.forEach(({ sides }, k) => {
    const own = parts.filter(({ from, to }) => from === k && to === k)
    assert.ok(own.some(({ solid }) => solid.index.length > 0), `storey ${k}`)
    assert.equal(own.some(({ goods }) => goods.index.length > 0), sides.some(({ kind }) => kind), `goods of storey ${k}`)
  })
  assert.ok(parts.some(({ glass }) => glass.index.length > 0))
  let bytes = 0
  for (const { from, to, solid, glass, goods } of parts) {
    assert.ok(from >= 0 && from <= to && to <= last)
    for (const builder of [solid, glass, goods]) {
      assert.ok([...builder.position, ...builder.normal].every(Number.isFinite))
      for (const array of Object.values(builder.arrays())) bytes += array.byteLength
    }
    for (let i = 1; i < solid.position.length; i += 3) assert.ok(solid.position[i] > lowest - 0.8 && solid.position[i] <= room.hall.top + 0.01)
  }
  assert.ok(bytes < 20 * MB, `${bytes / MB} MB`)
})

test('a glass roof with a turn lies along the way of an escalator with this turn', () => {
  const box = [-1, 0, 1, 10]
  assert.deepEqual(turned(box), [[-1, 10], [1, 10], [1, 0], [-1, 0]])
  const round = (ring) => ring.map((p) => p.map((v) => Math.round(v * 1000) / 1000 + 0))
  // An escalator with a turn of 90 degrees goes up to the right.
  assert.deepEqual(round(turned(box, 90)), [[10, 1], [10, -1], [0, -1], [0, 1]])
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

test('a shop shows the same kind of goods in every mall, and burgers are not sold in a bar', () => {
  const kinds = new Map()
  for (const { hall } of MALLS) for (const { name, kind } of hall.storeys.flatMap(({ sides, islands = [] }) => [sides, ...islands]).flat()) if (name) {
    assert.equal(kind, kinds.get(name) ?? kind, name)
    kinds.set(name, kind)
  }
  assert.deepEqual(['HESBURGER', 'KFC', 'MYSUSHI', 'KLICK'].map((name) => kinds.get(name)), ['fast', 'fast', 'sushi', 'phones'])
})
