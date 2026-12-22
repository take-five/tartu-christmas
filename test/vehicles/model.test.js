import test from 'node:test'
import assert from 'node:assert/strict'
import { rng } from '../../src/random.js'
import { buildModel } from '../../src/vehicles/VehicleRenderer.js'
import { KIND } from '../../src/vehicles/model/kinds.js'
import { PAINTS, TYPES, createLook } from '../../src/vehicles/types.js'

const triangles = (model) => model.reduce((sum, g) => sum + g.index.count / 3, 0)
const kinds = ({ attributes: { part } }) => new Set(Array.from({ length: part.count }, (_, i) => part.getX(i)))

for (const [name, type] of Object.entries(TYPES)) test(`the ${name} has its real size at each level, and distant levels are simple`, () => {
  const [near, mid, far] = ['near', 'mid', 'far'].map((level) => buildModel(name, level))
  assert.ok(triangles(near) < 6500, `${triangles(near)}`)
  assert.ok(triangles(mid) < 1050, `${triangles(mid)}`)
  assert.ok(triangles(far) < 270, `${triangles(far)}`)
  for (const [solid] of [near, mid, far]) {
    solid.computeBoundingBox()
    const { min, max } = solid.boundingBox
    assert.ok(Math.abs(min.z - type.nose) < 0.09 && Math.abs(max.z - type.tail) < 0.09, `${min.z} to ${max.z}`)
    assert.ok(min.y > -0.01 && min.y < 0.07 && Math.abs(max.y - type.height) < 0.09, `${min.y} to ${max.y}`)
    assert.ok(max.x < type.width / 2 + 0.3 && Math.abs(max.x + min.x) < 0.02, `${min.x} to ${max.x}`)
    assert.ok(![...solid.attributes.position.array, ...solid.attributes.normal.array].some(Number.isNaN))
    for (const kind of ['head', 'tail', 'paint', 'plate']) assert.ok(kinds(solid).has(KIND[kind]), kind)
  }
  assert.ok(near[1].index.count > 0 && kinds(near[0]).has(KIND.driver))
})

test('vehicles get many colours, all types and plates with three digits and three letters', () => {
  const random = rng(5)
  const looks = Array.from({ length: 600 }, () => createLook(random))
  assert.equal(new Set(looks.map((l) => l.type)).size, Object.keys(TYPES).length)
  assert.ok(new Set(looks.map((l) => l.paint)).size >= PAINTS.length - 1)
  assert.ok(looks.every((l) => l.digits < 1000 && l.letters < 26 ** 3 && l.snow < 0.2))
  const parked = Array.from({ length: 600 }, () => createLook(random, { parked: true }))
  assert.ok(parked.every((l) => l.type !== 'lorry'))
  const covered = parked.filter((l) => l.snow > 0.5).length / parked.length
  assert.ok(covered > 0.3 && covered < 0.6, `${covered}`)
})
