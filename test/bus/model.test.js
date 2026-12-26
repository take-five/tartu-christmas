import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as THREE from 'three'
import { rgb } from '../../src/geo/MeshBuilder.js'
import { buildModel } from '../../src/bus/BusRenderer.js'
import { KIND, MOVE } from '../../src/bus/model/Shape.js'
import { readCabin } from '../../src/bus/model/detailedCabin.js'
import { OPENINGS } from '../../src/bus/model/body.js'
import { ROWS } from '../../src/bus/model/cabin.js'
import { STRIPS, stripUv } from '../../src/bus/model/prints.js'
import { SHEET, rowsOf, twoLines } from '../../src/bus/model/sheet.js'
import { axesOf, within } from '../../src/bus/pose.js'
import { BUS, DOORS, FRONT, REAR } from '../../src/bus/size.js'
import { SEATS } from '../../src/bus/seats.js'
import { PLACES } from '../../src/passengers/plan.js'
import { rides } from './rides.js'

const [near, far] = [await buildModel(true), await buildModel(false)]
const load = async () => new Uint8Array(await readFile(new URL('../../public/bus/cabin.glb.gz', import.meta.url))).buffer
const [detailed, panes] = await readCabin({ load })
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

/** The panels with the next stop: { x: [from, to], y: [from, to], z }. */
function newsPanels() {
  const points = corners(near[0], (kind) => kind === KIND.news)
  return [...new Set(points.map(([, , z]) => z))].map((z) => {
    const at = (k) => points.filter((p) => p[2] === z).map((p) => p[k])
    return { x: [Math.min(...at(0)), Math.max(...at(0))], y: [Math.min(...at(1)), Math.max(...at(1))], z }
  })
}

const both = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
const [body, simple, detail] = [near[0], near[2], detailed].map((geometry) => new THREE.Mesh(geometry, both))
/** What the player can see from a seat, with the simple and with the detailed cabin. */
const CABINS = { simple: [body, simple], detailed: [body, detail] }
const eyeOf = ({ x, y, z }) => new THREE.Vector3(x, y, z)
/** Points on a panel, from edge to edge. */
const pointsOf = ({ x, y, z }) => Array.from({ length: 21 }, (_, i) => [0.1, 0.35, 0.65, 0.9].map((k) => new THREE.Vector3(x[0] + (x[1] - x[0]) * (0.02 + 0.048 * i), y[0] + (y[1] - y[0]) * k, z))).flat()
/** Panels ahead of a seat, the nearest one first. */
const ahead = (seat) => newsPanels().filter(({ z }) => z < seat.z - 1).sort((a, b) => b.z - a.z)
const rayTo = (eye, point) => {
  const way = point.clone().sub(eye)
  return new THREE.Raycaster(eye, way.clone().normalize(), 0.05, way.length() - 0.01)
}
/** The points of a panel that the cabin or one of these heads hides from a seat. */
const covered = (cabin, seat, panel, heads = []) => pointsOf(panel).filter((point) => {
  const ray = rayTo(eyeOf(seat), point)
  return ray.intersectObjects(cabin).length || heads.some((head) => ray.ray.intersectsSphere(head))
}).map(({ x, y }) => `${x.toFixed(2)}, ${y.toFixed(2)}`)

test('from every seat of the player nothing covers the panel with the next stop', () => {
  // The heads of passengers who sit, with their hats.
  const heads = PLACES.map((p) => new THREE.Sphere(new THREE.Vector3(p.x, p.cushion + 0.82, p.hips), 0.17))
  for (const [name, cabin] of Object.entries(CABINS)) for (const seat of SEATS) {
    assert.ok(ahead(seat).length, `${seat.name} has a panel ahead`)
    assert.deepEqual(covered(cabin, seat, ahead(seat)[0], heads), [], `${seat.name}, ${name}`)
  }
})

test('the player sees the whole panel after getting on, without turning the head', () => {
  for (const seat of SEATS) {
    // The window of a player who reported the rails. The angles are those of Walker.sit and main.js.
    // The card of the page with the stop is in the upper right corner.
    const camera = new THREE.PerspectiveCamera(62, 1244 / 745, 0.12, 100)
    camera.position.copy(eyeOf(seat))
    camera.rotation.set(-0.04, seat.yaw, 0, 'YXZ')
    camera.updateMatrixWorld()
    const outside = pointsOf(ahead(seat)[0]).map((point) => point.project(camera)).filter(({ x, y }) => Math.abs(x) > 0.95 || Math.abs(y) > 0.95 || (x > 0.46 && y > 0.4))
    assert.equal(outside.length, 0, `${seat.name}: ${outside.length} points are outside the picture or below the card`)
  }
})

test('the window seat on the right also has a free view to the panel at the front', () => {
  for (const [name, cabin] of Object.entries(CABINS)) assert.deepEqual(covered(cabin, SEATS[0], ahead(SEATS[0])[1]), [], name)
})

test('the long rails are near the ceiling, above the heads of people who sit', () => {
  const { position, color } = near[2].attributes
  const yellow = rgb('#e0ac18')
  const { array } = near[2].index
  const heights = []
  for (let i = 0; i < array.length; i += 3) {
    const face = [...array.slice(i, i + 3)]
    if (!face.every((k) => yellow.every((v, c) => Math.abs(color.array[k * 3 + c] - v) < 1e-4))) continue
    const [xs, ys, zs] = [0, 1, 2].map((axis) => face.map((k) => position.array[k * 3 + axis]))
    // The rail at the wall for prams is low.
    if (Math.max(...zs) - Math.min(...zs) > 0.4 && Math.max(...xs.map(Math.abs)) < 1) heights.push(Math.min(...ys) - BUS.floor)
  }
  assert.ok(heights.length, 'there are rails')
  assert.ok(Math.min(...heights) > 1.8 && Math.max(...heights) < 1.96, `${Math.min(...heights)}`)
})

test('somebody who walks through the aisle hides less than a third of the panel from a seat at a window', () => {
  for (const seat of SEATS.filter(({ x }) => Math.abs(x) > 0.8)) {
    for (let z = ahead(seat)[0].z + 0.3; z < seat.z; z += 0.3) {
      // The head of an adult of 1.75 m.
      const head = new THREE.Sphere(new THREE.Vector3(0, BUS.floor + 1.63, z), 0.13)
      const hidden = covered(CABINS.detailed, seat, ahead(seat)[0], [head]).length
      assert.ok(hidden < 28, `${seat.name}: ${hidden} of 84 points at ${z.toFixed(1)}`)
    }
  }
})

/** The first place that a ray hits in the detailed cabin. */
const hit = (from, way, far = 5) => new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...way), 0, far).intersectObject(detail)[0]?.point

test('the detailed cabin has all attributes of the bus, and it stays inside the walls', () => {
  assert.deepEqual(Object.keys(detailed.attributes).sort(), Object.keys(near[0].attributes).sort())
  assert.ok(detailed.index.count / 3 < 150_000, `${detailed.index.count / 3}`)
  for (const geometry of [detailed, panes]) {
    geometry.computeBoundingBox()
    const { min, max } = geometry.boundingBox
    assert.ok(min.x > -BUS.width / 2 && max.x < BUS.width / 2 && min.y > 0.32 && max.y < 2.75 && min.z > FRONT && max.z < REAR)
  }
  const kinds = new Set(Array.from({ length: detailed.attributes.part.count }, (_, i) => detailed.attributes.part.getX(i)))
  assert.deepEqual([...kinds].sort((a, b) => a - b), [KIND.lamp, KIND.matt, KIND.gloss, KIND.fabric, KIND.floor])
})

test('the detailed cabin has a cushion at each seat, at the height where people sit', () => {
  assert.equal(ROWS.flatMap(({ xs }) => xs).length, 27)
  for (const { z, raise, xs } of ROWS) for (const x of xs) {
    const { y } = hit([x, BUS.floor + raise + 0.8, z - 0.02], [0, -1, 0])
    assert.ok(Math.abs(y - BUS.floor - raise - 0.455) < 0.02, `${x}, ${z}: ${y - BUS.floor - raise}`)
  }
  for (const { x, z, floor, front } of PLACES) {
    const under = hit([x, floor + 0.3, front], [0, -1, 0])
    assert.ok(Math.abs(under.y - floor) < 0.02, `the feet at ${x}, ${z} are ${floor - under.y} above the floor`)
  }
})

test('people can walk through the aisle and the doors of the detailed cabin', () => {
  for (const y of [BUS.floor + 0.15, BUS.floor + 0.8, BUS.floor + 1.4]) {
    for (const x of [-0.2, 0, 0.2]) assert.equal(hit([x, y, -3.5], [0, 0, 1], 8.4), undefined, `the aisle at ${x}, ${y}`)
    for (const [from, to] of OPENINGS) for (let z = from + 0.05; z < to; z += 0.1) {
      assert.equal(hit([1.27, y, z], [-1, 0, 0], 0.65), undefined, `the door at ${z}, ${y}`)
    }
  }
})

test('nothing in the detailed cabin is where the open doors stand', () => {
  const inTheWay = corners(detailed, () => true).filter(([x, y, z]) => x > 0.62 && x < 1.1 && y > 0.75 && y < 2.25 && OPENINGS.some(([from, to]) => z > from - 0.075 && z < to + 0.075))
  assert.deepEqual(inTheWay.slice(0, 3), [])
})

const triangles = (geometry, kind) => {
  const { index, attributes: { position, uv, color, part } } = geometry
  const read = (from, i, size) => Array.from({ length: size }, (_, k) => from.getComponent(i, k))
  return Array.from({ length: index.count / 3 }, (_, t) => [0, 1, 2].map((k) => index.getX(t * 3 + k))).filter(([a]) => part.getX(a) === kind)
    .map((abc) => abc.map((i) => ({ at: read(position, i, 3), uv: read(uv, i, 2), light: Math.max(...read(color, i, 3)) })))
}

test('the pattern of the fabric is not stretched on the seats', () => {
  const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]))
  const sides = triangles(detailed, KIND.fabric).flatMap(([a, b, c]) => [[a, b], [b, c], [c, a]]).filter(([a, b]) => far(a.at, b.at) > 0.04)
  const stretched = sides.filter(([a, b]) => Math.abs(far(a.uv, b.uv) / far(a.at, b.at) - 1) > 0.25)
  assert.ok(sides.length > 1000)
  assert.ok(stretched.length < sides.length * 0.1, `${stretched.length} of ${sides.length}`)
})

test('the lamps light the floor and the fabric in the whole bus', () => {
  for (const [kind, least] of [[KIND.floor, 0.1], [KIND.fabric, 0.22]]) {
    const lights = triangles(detailed, kind).flat().map(({ light }) => light).sort((a, b) => a - b)
    assert.ok(lights[Math.floor(lights.length / 2)] > least, `${kind}: ${lights[Math.floor(lights.length / 2)]}`)
  }
})
