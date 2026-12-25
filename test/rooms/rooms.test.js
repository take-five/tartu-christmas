import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { area, inside } from '../../src/geo/polygon.js'
import { Door } from '../../src/rooms/Door.js'
import { Room } from '../../src/rooms/Room.js'
import { withRoomFloors } from '../../src/rooms/floors.js'
import { GLASS } from '../../src/rooms/front.js'
import { furnitureColliders } from '../../src/rooms/furniture.js'
import { hollowed } from '../../src/rooms/hollow.js'
import { ROOMS, addTestRoom } from '../../src/rooms/list.js'
import { TEST_ROOM } from '../../src/rooms/testRoom.js'
import { buildTile } from '../../src/tiles/buildTile.js'
import { tileOf } from '../../src/tiles/grid.js'
import { chunkOf } from '../../src/town/Chunk.js'
import { clearInCity } from '../../src/people/obstacles.js'
import { rng } from '../../src/random.js'
import { go, walkerIn } from '../support/walk.js'
import { loadTown } from '../town/town.js'

addTestRoom()
const [room] = ROOMS.filter((r) => r.name === TEST_ROOM.name)
const [x0, z0] = room.frame.at(0, 0)
const city = loadTown(chunkOf(x0, z0))
const { ground } = city.terrain
const house = city.buildingLookup.at(...room.ring[0]).find((b) => b.id === room.house)
const spot = (u, v) => room.frame.at(u, v)
const wallDistance = (rings, x, z) => Math.min(...rings.flatMap((ring) => ring.map((a, i) => {
  const b = ring[(i + 1) % ring.length]
  const t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2)))
  return Math.hypot(x - a[0] - (b[0] - a[0]) * t, z - a[1] - (b[1] - a[1]) * t)
})))

/** A player with a door that works as in the page. */
function visitor(u, v) {
  const door = new Door(room.doors[0])
  const furniture = furnitureColliders(room)
  const outside = walkerIn(city)
  const w = outside(...spot(u, v))
  const { collidersAround } = w.world
  Object.assign(w.world, {
    isIndoors: () => room.holds(w.x, w.floor, w.z, ground),
    collidersAround: (x, z) => [...furniture, ...door.colliders(GLASS), ...collidersAround(x, z)],
  })
  const { update } = w
  w.update = (dt) => {
    door.update(dt, w)
    update.call(w, dt)
  }
  return { w, door }
}

test('a room with two doors divides the wall around it into two parts', () => {
  const ring = [[0, 0], [10, 0], [10, 8], [0, 8]]
  const plan = { name: 'hall', house: 1, wall: [[10, 0], [0, 0]], plan: [[1, 0.5], [9, 0.5], [9, 7.5], [1, 7.5]], rise: 0, height: 3 }
  const one = new Room({ ...plan, doors: [{ u: 3, w: 1, h: 2 }] })
  const two = new Room({ ...plan, doors: [{ u: 3, w: 1, h: 2 }, { wall: [[0, 8], [10, 8]], u: 4, w: 2, h: 2 }] })
  const solid = (r) => hollowed([ring], [r]).map(area)
  assert.equal(solid(one).length, 1)
  assert.ok(Math.abs(solid(one)[0] - (80 - 56 - 0.5)) < 1e-6)
  assert.equal(solid(two).length, 2)
  assert.ok(Math.abs(solid(two)[0] + solid(two)[1] - (80 - 56 - 0.5 - 1)) < 1e-6)
  assert.ok(!hollowed([ring], [two]).some((part) => inside(part, 5, 4)))
})

test('the floor is above the ground of the house, and the player can step on it', () => {
  const floor = room.floorAt(ground)
  for (let u = 3.5; u <= 13.5; u += 0.5) for (let v = 0.35; v <= 7; v += 0.5) assert.ok(floor > ground(...spot(u, v)) + 0.03, `${u}, ${v}`)
  assert.ok(room.rise <= 0.5)
  assert.equal(city.terrain.walk(...spot(8.5, 3), floor), floor)
  assert.ok(city.terrain.walk(...spot(8.5, -1), floor) < floor)
})

test('the player walks in and out through the door, and the door closes after them', () => {
  const { w, door } = visitor(8.5, -5)
  assert.equal(door.open, 0)
  assert.equal(go(w, ...spot(8.5, 3), 20), true)
  assert.ok(Math.abs(w.y - 1.68 - room.floorAt(ground)) < 0.05)
  assert.equal(go(w, ...spot(9.5, 5.5), 20), true)
  w.held.clear()
  for (let i = 0; i < 120; i++) w.update(1 / 60)
  assert.equal(door.open, 0)
  assert.equal(go(w, ...spot(8.5, 3), 20), true)
  assert.equal(go(w, ...spot(8.5, -5), 20), true)
  w.held.clear()
  for (let i = 0; i < 120; i++) w.update(1 / 60)
  assert.equal(door.open, 0)
  assert.equal(w.floor, ground(w.x, w.z))
})

test('a player who runs about in the room does not get into a wall, is not lifted out, and can leave', () => {
  const { w } = visitor(8.5, -4)
  const random = rng(7)
  assert.equal(go(w, ...spot(8.5, 3), 20), true)
  w.held.add('KeyW')
  w.held.add('ShiftLeft')
  let nearest = Infinity
  for (let i = 0; i < 6000; i++) {
    if (i % 20 === 0) w.yaw = random() * 7
    if (i % 500 === 0) w.held.add('Space')
    else w.held.delete('Space')
    w.update(1 / 30)
    if (!room.holds(w.x, w.floor, w.z, ground)) Object.assign(w, { x: spot(8.5, 3)[0], z: spot(8.5, 3)[1], floor: room.floorAt(ground) })
    else nearest = Math.min(nearest, wallDistance(house.hollow, w.x, w.z))
    assert.equal(w.free, false)
  }
  // A corner of the picture is 0.19 m in front of the eyes on a wide screen.
  assert.ok(nearest > 0.2, `${nearest} m from a wall`)
  w.held.clear()
  assert.equal(go(w, ...spot(8.5, 3), 20), true)
  assert.equal(go(w, ...spot(8.5, -4), 20), true)
})

test('people and dogs have no place in the room or its doorway', () => {
  const free = clearInCity(city, [])
  for (const [u, v] of [[8.5, 0.1], [8.5, 1], [8.5, 3], [11, 5]]) assert.equal(free(...spot(u, v), room.floorAt(ground)), false)
})

test('no wall is drawn across the openings, and only the closed front is in front of them', () => {
  const place = [0, 1].map((k) => house.ring.reduce((sum, p) => sum + p[k], 0) / house.ring.length)
  const ray = new THREE.Raycaster()
  for (const near of [true, false]) {
    const { parts, figures } = buildTile(...tileOf(...place), near, city)
    const fronts = figures.filter((f) => f.room === room.name)
    assert.equal(fronts.length, room.openings.length)
    const count = { open: 0, closed: 0 }
    for (const opening of room.openings) {
      const [x, z] = opening.frame.at(opening.u, -1)
      ray.set(new THREE.Vector3(x, room.floorAt(ground) + opening.y + opening.h * 0.6, z), new THREE.Vector3(opening.frame.into[0], 0, opening.frame.into[1]))
      ray.far = 3
      for (const [name, { arrays }] of Object.entries(parts)) {
        if (!arrays?.index || name === 'ground') continue
        const hidden = fronts.map((f) => f.spans[name]).filter(Boolean)
        const isFront = (_, k) => hidden.some(([from, size]) => k >= from && k < from + size)
        for (const [kind, index] of [['open', arrays.index.filter((v, k) => !isFront(v, k))], ['closed', arrays.index.filter(isFront)]]) {
          const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(arrays.position, 3)).setIndex([...index])
          count[kind] += Math.min(1, ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).length)
        }
      }
    }
    assert.equal(count.open, 0)
    assert.ok(count.closed >= room.openings.length)
  }
})

test('a landmark with its own obstacles opens in the same way, and a door in it that slides leaves the way free', () => {
  // A plain hall on open ground near the test room stands for a mall.
  const middle = spot(8.5, -9)
  const at = (a, b) => [middle[0] + a, middle[1] + b]
  const hall = new Room({
    name: 'hall', house: 0, wall: [at(-3, 3), at(-3, -3)].toReversed(), plan: [[0.5, 0.4], [5.5, 0.4], [5.5, 5.6], [0.5, 5.6]],
    rise: 0.1, height: 4, doors: [{ u: 3, w: 2, h: 2.5, slides: true }],
  })
  const ring = [at(-3, -3), at(3, -3), at(3, 3), at(-3, 3)]
  const outline = area(ring) > 0 ? ring : ring.toReversed()
  const door = new Door(hall.doors[0])
  door.update(1, { x: hall.doors[0].middle[0], z: hall.doors[0].middle[1] })
  assert.equal(door.open, 1)
  assert.deepEqual(door.colliders(GLASS), [])
  const start = hall.frame.at(3, -1.5)
  const enter = (collider) => {
    const terrain = { ...city.terrain, walk: (x, z, y) => (hall.covers(x, z) ? hall.floorAt(ground) : city.terrain.walk(x, z, y)) }
    const w = walkerIn(city)(...start)
    w.world = { ...w.world, city: Object.assign(Object.create(city), { terrain, buildingLookup: { at: () => [] } }), collidersAround: () => [collider], isIndoors: () => hall.covers(w.x, w.z) }
    return go(w, ...hall.frame.at(3, 3), 20)
  }
  assert.equal(enter({ ring: outline }), false)
  assert.equal(enter({ ring: outline, hollow: hollowed([outline], [hall]) }), true)
})

test('without rooms near, the floors are those of the city', () => {
  const walk = withRoomFloors(() => 5, () => 0)
  assert.equal(walk(0, 0, 5), 5)
})
