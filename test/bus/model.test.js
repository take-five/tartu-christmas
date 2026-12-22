import test from 'node:test'
import assert from 'node:assert/strict'
import { buildModel } from '../../src/bus/BusRenderer.js'
import { KIND, MOVE } from '../../src/bus/model/Shape.js'
import { STRIPS, stripUv } from '../../src/bus/model/prints.js'
import { SHEET, rowsOf, twoLines } from '../../src/bus/model/sheet.js'
import { axesOf, within } from '../../src/bus/pose.js'
import { BUS, DOORS, FRONT, REAR } from '../../src/bus/size.js'
import { SEATS } from '../../src/bus/seats.js'
import { rides } from './rides.js'

const [near, far] = [await buildModel(true), await buildModel(false)]
const corners = (geometry, pick) => {
  const { position, part } = geometry.attributes
  return Array.from({ length: position.count }, (_, i) => i).filter((i) => pick(part.getX(i), part.getY(i))).map((i) => [position.getX(i), position.getY(i), position.getZ(i)])
}

test('the model has the size of a 12 m bus, and the far one is simple', () => {
  const triangles = (model) => model.reduce((sum, g) => sum + g.index.count / 3, 0)
  assert.ok(triangles(near) < 12_000, `${triangles(near)}`)
  assert.ok(triangles(far) < 3_200, `${triangles(far)}`)
  for (const [solid] of [near, far]) {
    solid.computeBoundingBox()
    const { min, max } = solid.boundingBox
    assert.ok(Math.abs(max.z - REAR) < 0.1 && min.z > FRONT - 0.35 && min.y >= -0.01 && max.y < 3.45)
    assert.ok(![...solid.attributes.position.array, ...solid.attributes.normal.array].some(Number.isNaN))
  }
})

test('all doors are on the right side, and they are at the places where the player gets on', () => {
  const doors = corners(near[0], (_, move) => move === MOVE.door)
  assert.ok(doors.every(([x]) => x > BUS.width / 2 - 0.15))
  for (const door of DOORS) assert.ok(doors.some(([, , z]) => Math.abs(z - door) < 0.1))
})

test('the left side has drawings along its whole length', () => {
  const left = corners(near[0], (kind) => kind === KIND.print).filter(([x, y]) => x < -BUS.width / 2 + 0.01 && y < 1.01)
  const along = left.map(([, , z]) => z).sort((a, b) => a - b)
  assert.ok(along[0] < FRONT + 0.5 && along.at(-1) > REAR - 0.5)
  for (const strip of STRIPS) for (const z of [strip.from, strip.to]) for (const y of [0.32, 1]) {
    const [u, v] = stripUv(strip, z, y)
    assert.ok(u >= 0.5 && u <= 1 && v >= 0.5 && v <= 1, `${u}, ${v}`)
  }
})

test('the displays have the texts of the timetable, and long texts take two lines', () => {
  const rows = rowsOf(rides.patterns)
  assert.ok(rows.has('2|Lõunakeskus - Kannikese - Nõlvaku'))
  assert.ok(rows.size <= 2 * (SHEET.height / SHEET.high))
  assert.deepEqual(twoLines('FI - Nõlvaku'), ['FI - Nõlvaku'])
  assert.deepEqual(twoLines('Lõunakeskus - Kannikese - Nõlvaku'), ['Lõunakeskus -', 'Kannikese - Nõlvaku'])
  for (const { sign } of rides.patterns) assert.equal(twoLines(sign).join(' '), sign)
})

test('the seats of the player are inside the bus, and the axes of the bus are at right angles on a slope', () => {
  for (const { x, y, z } of SEATS) assert.ok(Math.abs(x) < 1 && y > 1.4 && y < 2.2 && z > FRONT + 1 && z < REAR - 0.5)
  const axes = axesOf({ x: 10, z: 20, dx: 0.6, dz: -0.8 }, { y: 5, pitch: 0.1, lean: 0.05 })
  const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0)
  for (const [a, b] of [['right', 'up'], ['up', 'forward'], ['right', 'forward']]) assert.ok(Math.abs(dot(axes[a], axes[b])) < 1e-9)
  assert.deepEqual(within(axes, { x: 0, y: 0, z: 0 }), [10, 5, 20])
  assert.ok(within(axes, { x: 0, y: 0, z: -3 })[1] > 5, 'the front is higher on a way up')
})
