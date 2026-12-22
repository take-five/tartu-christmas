import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { addBuilding } from '../src/city/building.js'
import { styleOf } from '../src/city/styles.js'
import { addTownHall, isTownHall } from '../src/city/townHall.js'
import { MeshBuilder } from '../src/geo/MeshBuilder.js'
import { Bulbs } from '../src/light/Bulbs.js'
import { LightField } from '../src/light/LightField.js'
import { rng } from '../src/random.js'

const { buildings, roads } = JSON.parse(readFileSync(new URL('../src/data/plats.json', import.meta.url)))
const city = { buildings, roads }
const houses = buildings.filter((b) => !isTownHall(b))

function build(building, near, { buildings, roads } = city) {
  const names = ['plaster', 'roof', 'snow', 'wood', 'paint', 'metal', 'fabric', 'glow', 'pane']
  const builders = Object.fromEntries(names.map((n) => [n, new MeshBuilder()]))
  builders.window = new MeshBuilder({ windows: true })
  const ctx = { ...builders, builders, field: new LightField(), bulbs: new Bulbs() }
  if (isTownHall(building)) addTownHall(ctx, building)
  else addBuilding(ctx, building, { buildings, roads, near })
  const { window, wood, roof } = builders
  return { windows: [window.position, window.win], doors: [wood.position, wood.color], roofColour: roof.color.slice(0, 3), wallColour: builders.plaster.color.slice(0, 3), lights: ctx.field.lights, builders }
}
const look = ({ builders, ...rest }) => rest

test('near and far detail give equal lit windows, doors, colours and lights', () => {
  for (const b of houses) assert.deepEqual(look(build(b, false)), look(build(b, true)), `building ${b.id}`)
})

test('the build order does not change a building', () => {
  const forward = buildings.map((b) => build(b, true))
  const backward = buildings.toReversed().map((b) => build(b, true)).reverse()
  assert.deepEqual(backward, forward)
})

test('far detail has fewer triangles', () => {
  const triangles = (near) => houses.reduce((sum, b) => sum + Object.values(build(b, near).builders).reduce((n, m) => n + m.index.length / 3, 0), 0)
  assert.ok(triangles(false) < triangles(true) / 2)
})

// The south wall of this house looks along +z.
const id = Array.from({ length: 50 }, (_, i) => i + 1).find((i) => styleOf({ id: i }, rng(i)).groundKind === 'shop')
const house = { id, levels: 2, ring: [[500, 500], [512, 500], [512, 510], [500, 510]] }
const lightsWith = (kind, z = 516, others = []) => build(house, false, { buildings: [house, ...others], roads: [{ kind, line: [[450, z], [560, z]] }] }).lights

test('a house has shop and facade lights on the wall that faces a street', () => {
  for (const kind of ['pedestrian', 'residential', 'secondary']) {
    const lights = lightsWith(kind)
    assert.ok(lights.some((l) => l.radius === 6), `${kind}: shop light`)
    assert.ok(lights.some((l) => l.radius === 13), `${kind}: facade light`)
    assert.ok(lights.every((l) => l.z > 510), `${kind}: only on the street side`)
  }
})

test('a trunk road gives facade lights and no shops', () => {
  const lights = lightsWith('trunk')
  assert.ok(lights.length > 0)
  assert.equal(lights.filter((l) => l.radius === 6).length, 0)
})

test('a yard, a footpath, a distant street and a street behind another house give no lights', () => {
  const inFront = { id: 2, ring: [[495, 513], [517, 513], [517, 517], [495, 517]] }
  assert.deepEqual(lightsWith('service'), [])
  assert.deepEqual(lightsWith('footway'), [])
  assert.deepEqual(lightsWith('pedestrian', 540), [])
  assert.deepEqual(lightsWith('pedestrian', 520, [inFront]), [])
})

test('the nearest road decides, so a yard lane in front of a street gives no lights', () => {
  const line = (z) => [[450, z], [560, z]]
  const { lights } = build(house, false, { buildings: [house], roads: [{ kind: 'residential', line: line(520) }, { kind: 'service', line: line(514) }] })
  assert.deepEqual(lights, [])
})

test('the houses around the square keep their shopfronts', () => {
  const squareShops = ['Raekoja plats 1', 'Raekoja plats 6', 'Raekoja plats 8', 'Raekoja plats 10', 'Raekoja plats 12', 'Raekoja plats 14', 'Raekoja plats 16', 'Raekoja plats 20', 'Raekoja plats 9', 'Raekoja plats 11', 'Küüni 1', 'Küüni 2', 'Vabaduse pst 2']
  for (const address of squareShops) {
    const found = houses.filter((b) => `${b.street} ${b.number}` === address)
    assert.ok(found.some((b) => build(b, true).lights.some((l) => l.radius === 6)), address)
  }
})
