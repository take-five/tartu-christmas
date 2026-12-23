import test from 'node:test'
import assert from 'node:assert/strict'
import { addBuilding } from '../src/city/building.js'
import { styleOf } from '../src/city/styles.js'
import { MeshBuilder } from '../src/geo/MeshBuilder.js'
import { Bulbs } from '../src/light/Bulbs.js'
import { LightList } from '../src/light/LightList.js'
import { courtWalls, measuredRoof } from '../src/geo/measuredRoof.js'
import { simplify } from '../src/geo/polygon.js'
import { wallOf } from '../src/city/facade.js'
import { rng } from '../src/random.js'
import { loadCity } from './centre.js'

const city = loadCity()
const { buildings } = city

function build(building, near, { buildings, roads } = city.around(building.ring)) {
  const names = ['plaster', 'roof', 'snow', 'wood', 'paint', 'metal', 'fabric', 'glow', 'pane']
  const builders = Object.fromEntries(names.map((n) => [n, new MeshBuilder()]))
  builders.window = new MeshBuilder({ windows: true })
  const ctx = { ...builders, builders, field: new LightList(), bulbs: new Bulbs() }
  addBuilding(ctx, building, { buildings, roads, near })
  const { window, roof } = builders
  return { windows: [window.position, window.win], roofColour: roof.color.slice(0, 3), wallColour: builders.plaster.color.slice(0, 3), lights: ctx.field.lights, builders }
}
const look = ({ builders, ...rest }) => rest
const corners = ({ position, color }) => Array.from({ length: position.length / 3 }, (_, i) => [...position.slice(i * 3, i * 3 + 3), ...color.slice(i * 3, i * 3 + 3)].join())

const triangles = ({ builders }) => Object.values(builders).reduce((n, m) => n + m.index.length / 3, 0)

// One test for both, because it takes long to build all houses twice.
test('near and far detail give equal lit windows, doors, colours and lights, and far detail has fewer triangles', () => {
  const sum = { far: 0, near: 0 }
  for (const b of buildings) {
    const [far, near] = [build(b, false), build(b, true)]
    assert.deepEqual(look(far), look(near), `building ${b.id}`)
    // The near door also has panels and a frame.
    const parts = new Set(corners(near.builders.wood))
    assert.ok(corners(far.builders.wood).every((c) => parts.has(c)), `doors of building ${b.id}`)
    sum.far += triangles(far)
    sum.near += triangles(near)
  }
  assert.ok(sum.far < sum.near / 2, `${sum.far} and ${sum.near}`)
})

test('each door leaf up close is a painted door with panels, also under an arch', () => {
  // A door sticks out of its leaf by more than one layer of paint.
  const inFront = ([x, y, z], paint) => {
    let count = 0
    for (let i = 0; i < paint.length; i += 3) if (Math.hypot(paint[i] - x, paint[i + 1] - y, paint[i + 2] - z) < 1.2) count++
    return count
  }
  const arched = new Set(['Raekoja plats 12', 'Raekoja plats 16', 'Raekoja plats 20', 'Raekoja plats 9', 'Raekoja plats 11', 'Küüni 2', 'Vabaduse pst 2'])
  const sample = buildings.filter((b, i) => i % 12 === 0 || arched.has(`${b.street} ${b.number}`))
  let doors = 0
  for (const b of sample) {
    const { wood, paint } = build(b, true).builders
    for (let i = 0; i < wood.position.length; i += 12) {
      const leaf = wood.position.slice(i, i + 12)
      const middle = [0, 1, 2].map((k) => (leaf[k] + leaf[k + 3] + leaf[k + 6] + leaf[k + 9]) / 4)
      doors++
      assert.ok(inFront(middle, paint.position) > 60, `door of ${b.street} ${b.number}`)
    }
  }
  assert.ok(doors > 50, `${doors} doors`)
})

test('the build order does not change a building', () => {
  const sample = buildings.filter((_, i) => i % 12 === 0)
  const forward = sample.map((b) => build(b, true))
  const backward = sample.toReversed().map((b) => build(b, true)).reverse()
  assert.deepEqual(backward, forward)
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

test('the buildings around the square keep their shopfronts', () => {
  const squareShops = ['Raekoja plats 1', 'Raekoja plats 6', 'Raekoja plats 8', 'Raekoja plats 10', 'Raekoja plats 12', 'Raekoja plats 14', 'Raekoja plats 16', 'Raekoja plats 20', 'Raekoja plats 9', 'Raekoja plats 11', 'Küüni 2', 'Vabaduse pst 2']
  for (const address of squareShops) {
    const found = buildings.filter((b) => `${b.street} ${b.number}` === address)
    assert.ok(found.some((b) => build(b, true).lights.some((l) => l.radius === 6)), address)
  }
})

test('a low part of a wall does not take the windows from the high part', () => {
  const b = buildings.find((b) => b.street === 'Rüütli' && b.number === '22')
  const { position, normal } = build(b, false).builders.window
  // The long wall towards the street has the normal (0.97, -0.25).
  const street = position.filter((_, i) => i % 3 === 0 && normal[i] > 0.9)
  assert.ok(street.length > 60, `${street.length} corners of glass`)
})

test('a yard inside a building has windows', () => {
  let yards = 0
  for (const b of buildings.filter((b) => b.roof)) {
    const roof = measuredRoof(b.roof)
    const ring = simplify(b.ring)
    const long = courtWalls(roof, ring.map((_, i) => wallOf(ring, i))).filter(({ points: [a, c, d, e] }) => Math.hypot(a[0] - c[0], a[2] - c[2]) > 6 && d[1] > 6 && Math.abs(d[1] - e[1]) < 0.3)
    if (!long.length || styleOf(b, rng(b.id), 9).blank) continue
    const { position } = build(b, false).builders.window
    for (const { points: [a, c], normal } of long) {
      const [x, z] = [(a[0] + c[0]) / 2, (a[2] + c[2]) / 2]
      const near = position.some((_, i) => i % 3 === 0 && Math.abs((position[i] - x) * normal[0] + (position[i + 2] - z) * normal[2]) < 0.3 && Math.hypot(position[i] - x, position[i + 2] - z) < 5)
      assert.ok(near, `building ${b.id}`)
    }
    yards++
  }
  assert.ok(yards > 0)
})
