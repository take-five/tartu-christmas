import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { hasVehicles, roadWidth } from '../src/city/roads.js'
import { ASPHALT, surfaceLayers } from '../src/city/surfaces.js'
import { distanceToSegment, inside } from '../src/geo/polygon.js'
import * as circleK from '../src/landmarks/circleK.js'
import * as swedbank from '../src/landmarks/swedbank.js'
import { clearOf } from '../src/people/obstacles.js'
import { distanceBetween, distanceTo, outline } from '../src/vehicles/outline.js'
import { unpack } from '../src/vehicles/parked/look.js'
import { tracks } from './bus/rides.js'
import { loadCity } from './centre.js'
import { buildLandmark, checkLandmark } from './support/landmark.js'
import { read } from './town/town.js'

const city = loadCity()
const siteFor = ({ ids }) => {
  const { module, ...site } = city.landmarks.find((l) => l.id === ids[0])
  return site
}
const [station, bank] = [siteFor(circleK), siteFor(swedbank)]
/** Metres along the shop front from its corner at Soola street, and out from it. */
const at = (s, d) => [521.37 + 0.6846 * s - 0.72892 * d, 322.04 + 0.72892 * s + 0.6846 * d]
const { CANOPY, ISLANDS, PRICES } = circleK
const inCanopy = [[CANOPY.s0, CANOPY.d0], [CANOPY.s0, CANOPY.d1], [CANOPY.s1, CANOPY.d1], [CANOPY.s1, CANOPY.d0]].map((p) => at(...p))

const built = {
  station: checkLandmark(circleK, station, { top: 4.1, outside: 2, budget: 12000, rings: circleK.keepOut().map((k) => k.ring ?? k) }).near,
  bank: checkLandmark(swedbank, bank, { top: 17.4, budget: 20000 }).near,
}

test('both places replace the plain houses of the map', () => {
  for (const id of [30237951, 30235698]) {
    assert.ok(!city.buildings.some((b) => b.id === id))
    assert.equal(city.landmarks.filter((l) => l.id === id).length, 1)
  }
})

test('people walk below the canopy between the pumps, and not through pumps, posts and walls', () => {
  const free = clearOf(built.station.ctx.colliders, 0.3)
  const open = (s, d) => free(...at(s, d), -4.9)
  // Three lanes along the shop, and the way between the pumps from the street to the door.
  for (const d of [2.6, 5, 12, 18.6]) for (let s = 0; s < 26; s += 0.5) assert.ok(open(s, d), `lane at ${s}, ${d}`)
  for (let d = 0.5; d < 27; d += 0.5) assert.ok(open(13.1, d), `way to the door at ${d}`)
  for (const d of ISLANDS) for (const s of [6.6, 8.3, 17.9, 19.6]) assert.ok(!open(s, d), `pump or column at ${s}, ${d}`)
  for (const [s, d] of [[10, -1], [28, -12], [-7.9, 25.8], [-8.4, 22.7], [PRICES.s, PRICES.d0], [PRICES.s, PRICES.d1]]) assert.ok(!open(s, d), `obstacle at ${s}, ${d}`)
})

test('the canopy is high enough for a lorry, and only its columns reach the ground', () => {
  const { ctx } = built.station
  // The edge of the shop roof reaches a little below the canopy.
  const nearShop = (x, z) => distanceToSegment(x, z, at(0, 0), at(30, 0)) < 0.4
  const low = []
  for (const name of ['plaster', 'snow', 'glow']) {
    const { position } = ctx[name]
    for (let i = 0; i < position.length; i += 3) if (inside(inCanopy, position[i], position[i + 2]) && !nearShop(position[i], position[i + 2])) low.push([position[i], position[i + 1] + 4.87, position[i + 2]])
  }
  const pumps = circleK.ISLANDS.flatMap((d) => [[6.6, d], [19.6, d], [8.3, d], [17.9, d]]).map((p) => at(...p))
  for (const [x, y, z] of low) if (y < 4.4) assert.ok(pumps.some(([a, b]) => Math.hypot(x - a, z - b) < 2.8), `${x}, ${y}, ${z}`)
})

test('people pass the front of the bank below its upper floors, and not its walls', () => {
  const free = clearOf(built.bank.ctx.colliders, 0.3)
  const [end, corner, other] = [4, 5, 6].map((i) => bank.ring[i])
  for (const [a, b] of [[end, corner], [corner, other]]) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1])
    const point = (s, d) => [a[0] + ((b[0] - a[0]) * s + (b[1] - a[1]) * d) / l, a[1] + ((b[1] - a[1]) * s - (b[0] - a[0]) * d) / l]
    for (let s = 2; s < l - 2; s += 0.5) {
      assert.ok(free(...point(s, -0.6), -4), `open at ${s}`)
      assert.ok(!free(...point(s, -1.5), -4), `wall at ${s}`)
    }
  }
})

/** In the far model the front and the back of a letter are two sheets, 0.2 m apart. Lit triangles that touch neither a solid part nor another lit part that is held. */
function floating({ ctx }, reach = 0.25) {
  const triangles = ({ position, index }) => {
    const p = (i) => new THREE.Vector3().fromArray(position, index[i] * 3)
    return Array.from({ length: index.length / 3 }, (_, k) => {
      const triangle = new THREE.Triangle(p(k * 3), p(k * 3 + 1), p(k * 3 + 2))
      const corners = [triangle.a, triangle.b, triangle.c]
      return { triangle, corners, box: new THREE.Box3().setFromPoints(corners).expandByScalar(reach) }
    })
  }
  const near = new THREE.Vector3()
  const touch = (a, b) => a.box.intersectsBox(b.box) && [[a, b], [b, a]].some(([p, q]) => p.corners.some((c) => q.triangle.closestPointToPoint(c, near).distanceTo(c) < reach))
  let held = Object.entries(ctx.builders).filter(([name]) => name !== 'glow').flatMap(([, builder]) => triangles(builder))
  let left = triangles(ctx.glow)
  while (held.length && left.length) {
    const next = left.filter((t) => held.some((h) => touch(t, h)))
    left = left.filter((t) => !next.includes(t))
    held = next
  }
  return left.map(({ corners }) => corners[0].toArray())
}

test('no sign floats away from the thing that holds it', () => {
  for (const [module, site] of [[circleK, station], [swedbank, bank]]) assert.deepEqual(floating(buildLandmark(module, { ...site, far: true })), [])
})

test('the names on the roof of the bank stand on supports', () => {
  const { metal, glow } = built.bank.ctx
  const roof = 17.85 - 4.05
  const bars = []
  for (let i = 0; i < metal.position.length; i += 3) if (metal.position[i + 1] > roof + 0.7 && metal.position[i + 1] < roof + 1) bars.push([metal.position[i], metal.position[i + 2]])
  assert.ok(bars.length > 20)
  for (let i = 0; i < glow.position.length; i += 3) {
    const [x, y, z] = glow.position.slice(i, i + 3)
    if (y > roof + 0.5) assert.ok(bars.some(([a, b]) => Math.hypot(a - x, b - z) < 1.6), `${x}, ${y}, ${z}`)
  }
})

test('the forecourt is bare asphalt, and the service lane passes between the pumps', () => {
  const [x, z] = at(13, 12)
  const layer = surfaceLayers(city, [x - 1, x + 1, z - 1, z + 1]).findLast((l) => (l.ring ? inside(l.ring, x, z) : l.line.some((p, i) => i && distanceToSegment(x, z, l.line[i - 1], p) < l.width / 2)))
  assert.equal(layer.kind, ASPHALT)
  const pumps = ISLANDS.flatMap((d) => [[6.6, d], [8.3, d], [17.9, d], [19.6, d]]).map((p) => at(...p))
  for (const road of city.roads.filter(hasVehicles)) for (let i = 1; i < road.line.length; i++) for (const [px, pz] of pumps) {
    assert.ok(distanceToSegment(px, pz, road.line[i - 1], road.line[i]) > roadWidth(road) / 2 + 0.5, `${road.line[i]}`)
  }
})

test('no lamp, tree, bench, stop, traffic light, parked car or bus is inside the new objects', () => {
  const { colliders } = built.station.ctx
  const all = [...colliders, ...built.bank.ctx.colliders]
  const free = clearOf(all, 0.1)
  const points = [...city.lamps, ...city.benches, ...city.stops, ...city.trees.map(([x, z]) => ({ x, z })), ...read('traffic').plans.flatMap(({ posts }) => posts.map(([x, z]) => ({ x: x / 10, z: z / 10 })))]
  for (const { x, z } of points) assert.ok(free(x, z, -4.5), `${x}, ${z}`)
  for (const { x, z } of [...city.lamps, ...city.benches]) assert.ok(!inside(inCanopy, x, z), `below the canopy: ${x}, ${z}`)
  const cars = Object.entries(read('parked')).flatMap(([key, list]) => unpack(key, list)).filter(({ x, z }) => Math.hypot(x - 500, z - 360) < 110)
  assert.ok(cars.length > 20)
  for (const car of cars) {
    const ring = outline(car, car.look.type)
    for (const c of all) assert.ok((c.ring ? distanceBetween(ring, c.ring) : c.from ? 1 : distanceTo(ring, c.x, c.z) - c.r) > 0.3, `car at ${car.x}, ${car.z}`)
  }
  const wide = clearOf(all, 1.4)
  for (const track of tracks) for (let i = 0; i < track.x.length; i++) assert.ok(wide(track.x[i], track.z[i], -4.5), `bus at ${track.x[i]}, ${track.z[i]}`)
})
