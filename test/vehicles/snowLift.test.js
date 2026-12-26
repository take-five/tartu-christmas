import test from 'node:test'
import assert from 'node:assert/strict'
import { buildModel } from '../../src/vehicles/VehicleRenderer.js'
import { LIFTS } from '../../src/vehicles/model/loft.js'

for (const name of ['small', 'estate', 'saloon', 'suv', 'van']) test(`snow lifts all faces of the ${name} together, and no gap opens below it`, () => {
  const lifts = new Map()
  for (const { attributes: { position, uv } } of buildModel(name, 'near')) for (let i = 0; i < position.count; i++) {
    if (uv.getX(i) < LIFTS - 0.5) continue
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 1000)).join()
    lifts.set(key, [...(lifts.get(key) ?? []), uv.getX(i) - LIFTS])
  }
  assert.ok([...lifts.values()].some(([lift]) => lift > 0.9), 'the roof has snow')
  for (const [key, all] of lifts) assert.ok(Math.max(...all) - Math.min(...all) < 0.02, `${key}: ${all}`)
})
