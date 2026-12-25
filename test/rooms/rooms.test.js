import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { area, inside } from '../../src/geo/polygon.js'
import { Door } from '../../src/rooms/Door.js'
import { Room } from '../../src/rooms/Room.js'
import { Rooms } from '../../src/rooms/Rooms.js'
import { withRoomFloors } from '../../src/rooms/floors.js'
import { GLASS } from '../../src/rooms/front.js'
import { furnitureColliders } from '../../src/rooms/furniture.js'
import { movePeople, peopleOf } from '../../src/rooms/guests.js'
import '../../src/rooms/mall/pieces.js'
import '../../src/rooms/mall/kvartalPieces.js'
import '../../src/rooms/mall/taskuPieces.js'
import '../../src/rooms/mall/eedenPieces.js'
import { placeOn } from '../../src/rooms/mall/walkers.js'
import { carried, hallColliders } from '../../src/rooms/mall/storeys.js'
import { MeshBuilder } from '../../src/geo/MeshBuilder.js'
import { drawShell } from '../../src/rooms/shell.js'
import { ceilingAt } from '../../src/rooms/vault.js'
import { Visits } from '../../src/rooms/Visits.js'
import { waysIn } from '../../src/rooms/ways.js'
import { peopleColliders } from '../../src/rooms/guests.js'
import { connect } from '../../src/people/network.js'
import { Strollers } from '../../src/people/strollers.js'
import { hollowed } from '../../src/rooms/hollow.js'
import { ROOMS, addTestRoom } from '../../src/rooms/list.js'
import { TEST_ROOM } from '../../src/rooms/testRoom.js'
import { buildTile } from '../../src/tiles/buildTile.js'
import { tileOf } from '../../src/tiles/grid.js'
import { chunkOf } from '../../src/town/Chunk.js'
import { clearInCity, clearOf } from '../../src/people/obstacles.js'
import { rng } from '../../src/random.js'
import { go, walkerIn } from '../support/walk.js'
import { Cast } from '../../src/people/cast.js'
import { loadPeople, wardrobeOf } from '../support/people.js'
import { loadTown } from '../town/town.js'

addTestRoom()
/** Each room with a free place in front of its door and one deeper inside. */
const PLACES = { [TEST_ROOM.name]: { door: 8.5, deep: [9.5, 5.5] }, cruffin: { door: 14.3, deep: [14.6, 3.6] }, karlova: { door: 4.95, deep: [9.5, 4.2] }, werner: { door: 21.1, deep: [19.35, 9] }, kaubamaja: { door: 47.3, deep: [48, 23] }, kvartal: { door: 75.72, deep: [21, 22.4] }, tasku: { door: 7, deep: [-9, 10] }, eeden: { door: 3.4, deep: [3.9, 14] } }
const CASES = ROOMS.map((room) => {
  const city = loadTown(chunkOf(...room.frame.at(0, 0)))
  const house = city.buildingLookup.at(...room.ring[0]).find((b) => b.id === room.house)
  // The tile at the middle of a landmark has its obstacles.
  const middleOf = (ring) => [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length)
  const middle = middleOf(house.ring)
  const others = city.landmarks.filter(({ id }) => room.also?.includes(id))
  const tiles = [house, ...others].map(({ ring }) => tileOf(...middleOf(ring)))
  const solid = buildTile(...tileOf(...middle), false, city).colliders.filter(({ hollow }) => hollow)
  // The first door can be in another wall than the one that the plan starts from.
  const { frame } = room.doors[0]
  const at = (v) => frame.at(PLACES[room.name].door, v)
  return { room, city, solid, ground: city.terrain.ground, house, tiles, spot: room.frame.at, at, ...PLACES[room.name] }
})
const wallDistance = (rings, x, z) => Math.min(...rings.flatMap((ring) => ring.map((a, i) => {
  const b = ring[(i + 1) % ring.length]
  const t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2)))
  return Math.hypot(x - a[0] - (b[0] - a[0]) * t, z - a[1] - (b[1] - a[1]) * t)
})))

/** A player with a door that works as in the page. */
function visitor({ room, city, ground, at }, v) {
  const door = new Door(room.doors[0])
  const furniture = [...furnitureColliders(room, room.floorAt(ground)), ...(room.hall ? hallColliders(room, room.floorAt(ground)) : [])]
  const outside = walkerIn(city)
  const w = outside(...at(v))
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

for (const one of CASES) {
  const { room, city, solid, ground, house, spot, at, deep } = one
  const [entrance] = room.doors
  const { name } = room

  test(`${name}: the floor is above the ground of the house or has a hole in it, and the player can step on it`, () => {
    const floor = room.floorAt(ground)
    const [us, vs] = [0, 1].map((k) => room.plan.map((p) => p[k]))
    for (let u = Math.min(...us); u <= Math.max(...us); u += 0.5) for (let v = Math.min(...vs); v <= Math.max(...vs); v += 0.5) {
      if (room.covers(...spot(u, v))) assert.ok(room.isSunk ? !inside(room.ring, ...spot(u, v)) || city.terrain.cuttings.near(...spot(u, v), 0) : floor > ground(...spot(u, v)) + 0.03, `${u}, ${v}`)
    }
    assert.ok(room.rise <= 0.5)
    assert.equal(city.terrain.walk(...at(1), floor + entrance.y), floor + entrance.y)
    assert.ok(city.terrain.walk(...at(-1), floor + entrance.y) < floor + entrance.y)
  })

  test(`${name}: the player walks in and out through the door, and the door closes after them`, () => {
    const { w, door: leaf } = visitor(one, -5)
    assert.equal(leaf.open, 0)
    assert.equal(go(w, ...at(3), 20), true)
    assert.ok(Math.abs(w.y - 1.68 - room.floorAt(ground) - entrance.y) < 0.1)
    assert.equal(go(w, ...spot(...deep), 20), true)
    w.held.clear()
    for (let i = 0; i < 120; i++) w.update(1 / 60)
    assert.equal(leaf.open, 0)
    assert.equal(go(w, ...at(3), 20), true)
    assert.equal(go(w, ...at(-5), 20), true)
    w.held.clear()
    for (let i = 0; i < 120; i++) w.update(1 / 60)
    assert.equal(leaf.open, 0)
    assert.equal(w.floor, ground(w.x, w.z))
  })

  test(`${name}: a player who runs about in the room does not get into a wall, is not lifted out, and can leave`, () => {
    const { w } = visitor(one, -4)
    const random = rng(7)
    assert.equal(go(w, ...at(3), 20), true)
    w.held.add('KeyW')
    w.held.add('ShiftLeft')
    let nearest = Infinity
    for (let i = 0; i < 6000; i++) {
      if (i % 20 === 0) w.yaw = random() * 7
      if (i % 500 === 0) w.held.add('Space')
      else w.held.delete('Space')
      w.update(1 / 30)
      if (!room.holds(w.x, w.floor, w.z, ground)) Object.assign(w, { x: at(3)[0], z: at(3)[1], floor: room.floorAt(ground) + entrance.y })
      else nearest = Math.min(nearest, wallDistance(house.hollow ?? solid.flatMap(({ hollow }) => hollow), w.x, w.z))
      assert.equal(w.free, false)
    }
    // A corner of the picture is 0.19 m in front of the eyes on a wide screen.
    assert.ok(nearest > 0.2, `${nearest} m from a wall`)
    w.held.clear()
    // In a hall no straight way leads from every place to the door.
    if (room.hall) [w.x, w.z, w.floor] = [...spot(...deep), room.floorAt(ground) + room.levelOf({ storey: room.hall.storeys.findIndex(({ y }) => y === 0), at: deep })]
    // In a cafe a way leads around the counter.
    else for (const place of waysIn(room, furnitureColliders(room))(room.frame.local(w.x, w.z), [entrance.u, 2])) assert.equal(go(w, ...spot(...place), 20), true, `${place}`)
    assert.equal(go(w, ...at(3), 20), true)
    assert.equal(go(w, ...at(-4), 20), true)
  })

  test(`${name}: people and dogs have no place in the room or its doorway`, () => {
    const free = clearInCity(city, solid)
    for (const place of [at(0.1), at(1), at(3), spot(...deep)]) assert.equal(free(...place, room.floorAt(ground)), false, `${place}`)
  })

  test(`${name}: no wall is drawn across the openings, and only the closed front is in front of them`, () => {
    const ray = new THREE.Raycaster()
    for (const near of [true, false]) {
      // A room in two houses can be in two tiles.
      const tiles = one.tiles.map((tile) => buildTile(...tile, near, city))
      assert.ok(tiles.flatMap(({ figures }) => figures.filter((f) => f.room === room.name)).length >= room.openings.length)
      const count = { open: 0, closed: 0 }
      for (const opening of room.openings) {
        // Beside the bar in the middle of a window.
        const [x, z] = opening.frame.at(opening.u + opening.w * 0.2, -1)
        ray.set(new THREE.Vector3(x, room.floorAt(ground) + opening.y + opening.h * 0.6, z), new THREE.Vector3(opening.frame.into[0], 0, opening.frame.into[1]))
        ray.far = 3
        for (const [name, { arrays }, figures] of tiles.flatMap(({ parts, figures }) => Object.entries(parts).map((part) => [...part, figures]))) {
          if (!arrays?.index || name === 'ground') continue
          const hidden = figures.filter((f) => f.room === room.name).map((f) => f.spans[name]).filter(Boolean)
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
}

test('the walls between the houses of Tasku are closed, and their gaps open with the room', () => {
  const { room, tiles, city } = CASES.find((c) => c.room.name === 'tasku')
  const parts = [...new Map(tiles.map((tile) => [`${tile}`, tile])).values()].map((tile) => {
    const { parts: { plaster }, figures } = buildTile(...tile, true, city)
    const spans = figures.filter((f) => f.room === 'tasku').map((f) => f.spans.plaster).filter(Boolean)
    const isFigure = (_, k) => spans.some(([from, size]) => k >= from && k < from + size)
    return [isFigure, (i, k) => !isFigure(i, k)].map((isKept) => {
      const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(plaster.arrays.position, 3)).setIndex([...plaster.arrays.index.filter(isKept)])
      return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))
    })
  })
  const y = room.floorAt(city.terrain.ground) + 1.5
  const count = room.crossings.map((gap) => {
    const [a, b] = gap.map((p) => room.frame.at(...p))
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const way = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
    // A short ray through the wall, `s` metres from the first end of the gap.
    const hits = (s, k) => {
      const from = new THREE.Vector3(a[0] + way[0] * s - way[1] * 0.3, y, a[1] + way[1] * s + way[0] * 0.3)
      const ray = new THREE.Raycaster(from, new THREE.Vector3(way[1], 0, -way[0]), 0, 0.6)
      return parts.reduce((sum, meshes) => sum + ray.intersectObject(meshes[k]).length, 0)
    }
    return { open: hits(long / 2, 1), closed: hits(long / 2, 0), beside: hits(long + 3, 1) }
  })
  // Each of the two houses has its own wall.
  assert.deepEqual(count, room.crossings.map(() => ({ open: 0, closed: 2, beside: 2 })))
})

test('a landmark with its own obstacles opens in the same way, and a door in it that slides leaves the way free', () => {
  // A plain hall on open ground near the test room stands for a mall.
  const { city, ground, spot } = CASES.find(({ room }) => room.name === TEST_ROOM.name)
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

test('a large room is near while the player is in it, and its nearest door counts outside', () => {
  const { room, spot } = CASES.find((c) => c.room.name === 'kaubamaja')
  assert.equal(room.distanceTo(...spot(45, 55)), 0)
  assert.ok(Math.abs(room.distanceTo(...spot(43.9, -3)) - 3) < 1e-6)
  assert.ok(Math.abs(room.distanceTo(...spot(47.3, -3)) - 3) < 1e-6)
})

for (const name of ['kaubamaja', 'kvartal', 'tasku', 'eeden']) test(`${name}: people walk through the hall and stay clear of things and walls`, () => {
  const { room, spot } = CASES.find((c) => c.room.name === name)
  const free = clearOf([...furnitureColliders(room), ...hallColliders(room, 0)], 0.25)
  const isFloor = (place, y) => room.heightsAt(...spot(...place)).some((h) => Math.abs(h - y) < 1e-6)
  for (const { way, storey = 0 } of room.walkers) for (let far = 0; far < 220; far += 0.5) {
    const { at } = placeOn(way, far)
    const y = room.levelOf({ storey, at })
    assert.ok(room.covers(...spot(...at)) && wallDistance([room.ring], ...spot(...at)) > 0.4 && free(...spot(...at), y) && isFloor(at, y), `${at} on ${storey}`)
  }
  for (const guest of [...room.guests, ...room.staff]) assert.ok(isFloor(guest.at, room.levelOf(guest)), `${guest.at}`)
})

test('people in the hall walk on, and stop for the player', async () => {
  const { room } = CASES.find((c) => c.room.name === 'kaubamaja')
  const characters = await loadPeople('w1', 'm1', 'w2', 'w9')
  const people = peopleOf(room, 0, new Cast(characters, rng(3)), wardrobeOf(characters))
  // Each one has a shadow on the floor of their storey.
  for (const { x, z, slope } of people) assert.ok(room.heightsAt(x, z).includes(slope.y))
  const [one] = people.filter((p) => p.way)
  const start = [one.x, one.z]
  for (let i = 0; i < 60; i++) movePeople(people, 1 / 30, room.frame, { x: 0, z: 0 })
  assert.ok(Math.hypot(one.x - start[0], one.z - start[1]) > 1)
  const { dir } = placeOn(one.way, one.far)
  const player = { x: one.x + room.frame.right[0] * dir[0] + room.frame.into[0] * dir[1], z: one.z + room.frame.right[1] * dir[0] + room.frame.into[1] * dir[1] }
  const stop = [one.x, one.z]
  for (let i = 0; i < 60; i++) movePeople(people, 1 / 30, room.frame, player)
  assert.ok(Math.hypot(one.x - stop[0], one.z - stop[1]) < 0.3)
  assert.equal(one.motion.clip, one.acts.idle)
})

/** A player in a mall whom the escalators carry. `visit` goes to one place after another, and `isAt` looks at the height above the first floor. */
function shopper(name = 'kaubamaja', v = -4) {
  const one = CASES.find((c) => c.room.name === name)
  const { room, ground, spot } = one
  const floor = room.floorAt(ground)
  const { w } = visitor(one, v)
  const { update } = w
  w.update = (dt) => {
    update.call(w, dt)
    const place = room.frame.local(w.x, w.z)
    const way = carried(room, place, w.floor - floor, dt)
    if (way) [w.x, w.z] = spot(place[0] + way[0], place[1] + way[1])
  }
  const visit = (...places) => {
    for (const place of places) assert.equal(go(w, ...spot(...place), 40), true, `${place} from ${room.frame.local(w.x, w.z)}`)
  }
  return { ...one, w, floor, visit, isOn: (k) => assert.ok(Math.abs(w.floor - floor - room.hall.storeys[k].y) < 0.05, `${w.floor - floor}`), isAt: (y) => assert.ok(Math.abs(w.floor - floor - y) < 0.05, `${w.floor - floor}`) }
}

test('the escalators carry the player to the upper floors and back, and nobody falls through the openings', () => {
  const { w, ground, spot, visit, isOn } = shopper()
  visit([47.3, 3], [47.6, 28], [49, 36.8], [46.1, 38.2])
  isOn(1)
  visit([46.05, 40], [46.05, 51.2])
  isOn(2)
  visit([48.2, 51.2], [48.4, 38], [46.05, 38], [46.05, 40], [46.05, 51.2])
  isOn(3)
  // The railings hold a person who walks against them.
  visit([48.2, 51.2], [48.4, 38])
  assert.equal(go(w, ...spot(45.1, 33), 5), false)
  isOn(3)
  visit([49.4, 36], [48.3, 37.6], [48.2, 51.2], [44.55, 51.2], [44.55, 49], [44.55, 38.1])
  isOn(2)
  visit([42.6, 38.1], [42.6, 51.2], [44.55, 51.2], [44.55, 49], [44.55, 38.1])
  isOn(1)
  visit([47.8, 37.6], [47.6, 28], [47.3, 3], [47.3, -4])
  assert.equal(w.floor, ground(w.x, w.z))
})

test('the player rides down to the food floor of Kaubamaja, goes out to Vabaduse avenue through each door and comes back up', () => {
  const { room, w, city, ground, spot, visit, isOn, isAt } = shopper()
  visit([47.3, 3], [47.6, 28], [49, 36.8], [48.3, 40])
  // The railing around the opening holds a person who walks against it.
  assert.equal(go(w, ...spot(45.3, 45), 5), false)
  isOn(1)
  visit([48.3, 51.4], [44.55, 51.6], [44.55, 49], [44.55, 38.1])
  isOn(0)
  const doors = room.doors.filter(({ y }) => y < -2)
  assert.equal(doors.length, 2)
  for (const door of doors) {
    const [u] = room.frame.local(...door.middle)
    visit([48.2, 38.2], [48.2, 57], [48.4, 61.5], [51, 65.5], [54, 74], [54, 84])
    isOn(0)
    visit([u, 91], [u, 93])
    isAt(door.y)
    visit([u, 95.5], [u, 99])
    assert.equal(w.floor, ground(w.x, w.z))
    let last = w.floor
    for (let v = 99; v > 94.6; v -= 0.1) {
      const y = city.terrain.walk(...spot(u, v), last)
      assert.ok(Math.abs(y - last) < 0.25, `a step of ${y - last} at ${v}`)
      last = y
    }
    visit([u, 95.5], [u, 93], [54, 84], [54, 74], [51, 65.5], [48.4, 61.5], [48.2, 57], [48.2, 38.2])
    isOn(0)
  }
  visit([46.05, 38], [46.05, 40], [46.05, 51.4])
  isOn(1)
})

test('the player walks through all passages of the second and the third floor of Kaubamaja', () => {
  const { w, spot, visit, isOn } = shopper()
  visit([47.3, 3], [47.6, 28], [49, 36.8], [46.1, 38.2], [46.05, 40], [46.05, 51.4])
  // To the window at Küüni street, to MyFitness, and to the shops at the far end.
  visit([51.8, 51.5], [51.8, 5], [44, 3], [51.8, 5], [51.8, 16], [31, 16], [31, 24], [36, 34], [39, 44], [40, 58.8], [52, 58.4])
  isOn(2)
  assert.equal(go(w, ...spot(52, 66), 5), false)
  isOn(2)
  visit([48.2, 51.8], [48.4, 38], [46.05, 38], [46.05, 40], [46.05, 51.4])
  visit([51.8, 51.5], [51.8, 60], [40, 60], [51.8, 57], [51.8, 14], [55.5, 12], [51.4, 14], [45, 16], [45, 3], [42, 16], [36, 20], [36, 38.6], [16.5, 39.2], [16.4, 30], [24, 29.7], [16.4, 30], [16.5, 39.2], [36, 38.6])
  isOn(3)
})

test('the player goes up the steps from Uueturu street, through each door into Kaubamaja and back', () => {
  const { room, w, city, ground, spot, visit, isAt } = shopper()
  const doors = room.doors.filter(({ frame }) => Math.abs(frame.into[0] - room.frame.right[0]) < 0.01)
  assert.equal(doors.length, 2)
  for (const door of doors) {
    const v = room.frame.local(...door.middle)[1]
    let last = city.terrain.walk(...spot(-7.5, v), 0)
    const street = last
    for (let u = -7.5; u < -0.4; u += 0.1) {
      const y = city.terrain.walk(...spot(u, v), last)
      assert.ok(y > last - 0.06 && y < last + 0.3, `a step of ${y - last} at ${u}`)
      last = y
    }
    assert.ok(last - street > 1.2, 'the doors are above the street')
    Object.assign(w, { x: spot(-9, v)[0], z: spot(-9, v)[1], floor: ground(...spot(-9, v)) })
    visit([-1.2, v], [1.2, v])
    isAt(door.y)
    visit([10, 17])
    isAt(0)
    visit([30, 17], [44, 18], [30, 17], [10, 17], [1.2, v], [-1.2, v], [-9, v])
    assert.equal(w.floor, ground(w.x, w.z))
  }
})

test('nobody in the hall of Kaubamaja stands or walks in a doorway', () => {
  const { room } = CASES.find((c) => c.room.name === 'kaubamaja')
  const places = [...room.guests, ...room.staff].map(({ at, storey }) => [at, storey])
  for (const { way, storey } of room.walkers) for (let far = 0; far < 220; far += 0.5) places.push([placeOn(way, far).at, storey])
  for (const door of room.doors) for (const [place, storey] of places) {
    const [x, z] = room.frame.at(...place)
    const isBeside = room.hall.storeys[storey].y === room.baseOf(door)
    assert.ok(!isBeside || Math.hypot(x - door.middle[0], z - door.middle[1]) > door.w / 2 + 1, `${place} on ${storey}`)
  }
})

test('in Kvartal the player goes from Turu street up to floor 2 and out to Aleksandri street on floor 1', () => {
  const one = CASES.find((c) => c.room.name === 'kvartal')
  const { room, ground, spot, at } = one
  const floor = room.floorAt(ground)
  const { w } = visitor(one, -4)
  const { update } = w
  w.update = (dt) => {
    update.call(w, dt)
    const place = room.frame.local(w.x, w.z)
    const way = carried(room, place, w.floor - floor, dt)
    if (way) [w.x, w.z] = spot(place[0] + way[0], place[1] + way[1])
  }
  const visit = (...places) => {
    for (const place of places) assert.equal(go(w, ...spot(...place), 40), true, `${place} from ${room.frame.local(w.x, w.z)}`)
  }
  const isOn = (k) => assert.ok(Math.abs(w.floor - floor - room.hall.storeys[k].y) < 0.05, `${w.floor - floor}`)
  assert.equal(go(w, ...at(2), 20), true)
  assert.ok(Math.abs(w.floor - floor - 1.1) < 0.05)
  // The foot of the escalator beside the doors stands on the slope. The right lane goes up.
  const [{ at: foot, along, run }] = room.hall.escalators.filter(({ turn }) => turn > 40 && turn < 50)
  const lane = (far) => [foot[0] + along[0] * far + along[1] * 0.75, foot[1] + along[1] * far - along[0] * 0.75]
  visit(lane(-1.2), lane(run + 1.2))
  isOn(1)
  // Along the passage, up the middle escalator and back down.
  const [middle] = room.hall.escalators.filter(({ storey }) => storey === 1)
  visit([33, 32.5], [52.5, 32.8], [middle.at[0] + 0.75, middle.at[1] - 1.5], [middle.at[0] + 0.75, middle.at[1] + middle.run + 1.5])
  isOn(2)
  assert.equal(go(w, ...spot(57, 48), 5), false)
  isOn(2)
  visit([middle.at[0] - 0.75, middle.at[1] + middle.run + 1.8], [middle.at[0] - 0.75, middle.at[1] - 1.2])
  isOn(1)
  visit([56, 33.5], [61.6, 32.5], [74.5, 26.4], [82, 22.7], [92.6, 15.5], [92.6, 9], [97.5, 8], [97.5, 5.2], [97.5, 1])
  assert.equal(w.floor, ground(w.x, w.z))
})

test('in Kvartal the player rides past Sokisahtel down to the closed doors of the car park and back', () => {
  const { room, w, spot, visit, isOn, isAt } = shopper('kvartal')
  const walkway = room.hall.escalators.find(({ rise }) => rise < 0)
  const [down, up] = [0.75, -0.75].map((side) => placesOn(walkway, side))
  visit([4.7, 12.5], [9.2, 11.8], [21.4, 22.4], [45.9, 23], [54.2, 28.2], [54.2, 49])
  isOn(0)
  // The shop is closed, also from the side of the passage.
  for (const place of [[50.8, 49.5], [54.2, 46], [51, 49.5]]) {
    assert.equal(go(w, ...spot(...place), 5), place[0] > 54, `${place}`)
    if (place[0] > 54) visit([54.2, 53], [51, 53])
  }
  visit([50, 53], down(-0.6), down(walkway.run + 1))
  isAt(walkway.rise)
  assert.ok(room.holds(w.x, w.floor, w.z, () => w.floor - walkway.rise - room.rise))
  assert.equal(go(w, ...spot(29, 52.9), 5), false)
  isAt(walkway.rise)
  visit(up(walkway.run + 1), up(-0.8), [51, 53], [54.2, 53])
  isOn(0)
})

test('in the lobby of the spa somebody stands behind the desk, and guests sit in the chairs', () => {
  const { room } = CASES.find((c) => c.room.name === 'kvartal')
  const inLobby = ({ storey }) => storey === 3
  const desk = room.furniture.find((piece) => inLobby(piece) && piece.kind === 'desk')
  assert.ok(room.staff.filter(inLobby).some(({ at: [u, v] }) => Math.abs(u - desk.at[0]) < desk.w / 2 && v < desk.at[1] - 0.4))
  const chairs = room.furniture.filter((piece) => inLobby(piece) && piece.kind === 'spaChair')
  const seated = room.guests.filter((guest) => inLobby(guest) && guest.seat)
  assert.ok(seated.length >= 2)
  for (const { at } of seated) assert.ok(chairs.some((chair) => Math.hypot(chair.at[0] - at[0], chair.at[1] - at[1]) < 0.3), `${at}`)
})

test('in Kvartal the player rides from floor 2 past the car park to the lobby of the spa and back', () => {
  const { room, w, city, ground, spot, visit, isOn } = shopper('kvartal')
  const [first, second, third] = room.hall.escalators.filter(({ turn }) => turn === 0)
  visit([4.7, 12.5], [9.2, 11.8], [21.4, 22.4], [45.9, 23], [54.2, 28.2], [51.8, 39.5])
  visit(placesOn(first, 0.75)(-1), placesOn(first, 0.75)(first.run + 1.2), [54.4, 56], [54.4, 37], [51.8, 39.8])
  isOn(1)
  // On floor 2 the way back to the front goes round the opening and the stand of Rentalier.
  visit(placesOn(second, 0.75)(-1), placesOn(second, 0.75)(second.run + 1.2), [60.6, 56], [60.6, 33], [50.9, 33], [51.8, 39.8])
  isOn(2)
  visit(placesOn(third, 0.75)(-1), placesOn(third, 0.75)(third.run + 1))
  isOn(3)
  // The desk, the doors to the changing rooms and the lifts end the way.
  visit([55, 58.6], [62, 60.4], [44, 60.4])
  assert.equal(go(w, ...spot(39.5, 60.4), 5), false)
  assert.equal(go(w, ...spot(55, 55.5), 5), false)
  isOn(3)
  visit([50.3, 60], placesOn(third, -0.75)(third.run + 1), placesOn(third, -0.75)(-1))
  isOn(2)
  assert.ok(w.floor > ground(w.x, w.z) && city.terrain.walk(w.x, w.z, w.floor) === w.floor)
})

test('in Tasku the player goes from Turu street up to floor 2 and floor 4 and back out', () => {
  const one = CASES.find((c) => c.room.name === 'tasku')
  const { room, ground, spot } = one
  const floor = room.floorAt(ground)
  const { w } = visitor(one, -4)
  const { update } = w
  w.update = (dt) => {
    update.call(w, dt)
    const place = room.frame.local(w.x, w.z)
    const way = carried(room, place, w.floor - floor, dt)
    if (way) [w.x, w.z] = spot(place[0] + way[0], place[1] + way[1])
  }
  const visit = (...places) => {
    for (const place of places) assert.equal(go(w, ...spot(...place), 40), true, `${place} from ${room.frame.local(w.x, w.z)}`)
  }
  const isOn = (k) => assert.ok(Math.abs(w.floor - floor - room.hall.storeys[k].y) < 0.05, `${w.floor - floor}`)
  const [first, second] = room.hall.escalators
  // The lane at `side` metres to the right of the middle, `far` metres from the foot.
  const lane = ({ at, along: [s, c] }, side, far) => [at[0] + s * far + c * side, at[1] + c * far - s * side]
  visit([-12.5, 2], lane(first, 0.75, -1), lane(first, 0.75, first.run + 1))
  isOn(1)
  // Below the high part of the long escalator, and round to its foot.
  visit([-13.5, 21], [-8.5, 19], [-8, 9], lane(second, 0.75, -1.2), lane(second, 0.75, second.run + 1.2))
  isOn(2)
  // The railing around the escalator holds a person.
  visit([-10.5, 24.5], [-9.6, 18])
  assert.equal(go(w, ...spot(...lane(second, 0, 8)), 5), false)
  isOn(2)
  visit([-10.5, 24.5], [-12.5, 28], lane(second, -0.75, second.run + 1), lane(second, -0.75, -1))
  isOn(1)
  // The railing around the opening above the main hall.
  visit([-8, 9], [-6, 17], [3.6, 17])
  assert.equal(go(w, ...spot(10, 22), 5), false)
  isOn(1)
  visit([4.7, 16.2], [-6, 17], [-8.5, 19], [-13.5, 21], lane(first, -0.75, first.run + 1), lane(first, -0.75, -1))
  isOn(0)
  // Through the passage and out to the bus station.
  visit([-12.5, 2], [-9, 3], [-9, 14], [-9, 24], [-12.4, 26.5], [-12.5, 64], [-4, 65.8], [12.5, 62.6], [18, 62])
  assert.equal(w.floor, ground(w.x, w.z))
  // Back in, past the shops to the part below the tower, and out at Plasku.
  visit([12.5, 62.6], [-4, 65.8], [-4.4, 88.6], [-13, 89.8], [-21, 90], [-28.6, 84.4], [-28.8, 78])
  assert.equal(w.floor, ground(w.x, w.z))
  visit([-28.6, 84.4], [-22, 92], [-22.3, 110], [-20.6, 122], [-14, 150])
  isOn(0)
  // Out to the hotel and back, and through the shop House to Soola street.
  visit([-13.9, 151.2], [-13, 156])
  assert.equal(w.floor, ground(w.x, w.z))
  visit([-13.9, 151.2], [-20.6, 122], [-22.3, 110], [-22, 92], [-13, 89.8], [-12.5, 64], [-12.4, 26.5], [-5, 28], [8, 28.6], [21.5, 28.4], [34, 25.5], [42.6, 24.4], [43.2, 17], [47, 14.4], [60, 14.8], [66, 14.3])
  assert.equal(w.floor, ground(w.x, w.z))
})

/** Places on stairs or on an escalator, `far` metres from the foot and `side` metres to the right of the middle. */
const placesOn = (stairs, side) => (far) => [stairs.at[0] + stairs.along[0] * far + stairs.along[1] * side, stairs.at[1] + stairs.along[1] * far - stairs.along[0] * side]

test('in Tasku the player goes up the stairs from the main hall, through CCC to the pub and back', () => {
  const { room, w, spot, visit, isOn } = shopper('tasku')
  const [stairs] = room.hall.escalators.filter(({ isStairs }) => isStairs)
  const on = placesOn(stairs, 0.5)
  visit([-12.5, 2], [-9, 3], [-9, 14], [-9, 24], [-5, 28], [8, 28.6], [21.5, 28.4], [24, 21], [26.6, 17.4], on(5))
  // Nobody who stands on the stairs is carried, and the railings hold.
  const wait = () => {
    for (let i = 0; i < 60; i++) w.update(1 / 60)
    return [w.x, w.z, w.floor]
  }
  w.held.clear()
  assert.deepEqual(wait(), wait())
  assert.equal(go(w, ...spot(33, 24), 4), false)
  assert.equal(go(w, ...spot(24, 25), 4), false)
  visit(on(9), on(11.4))
  isOn(1)
  visit([33.8, 34.6], [33.8, 39], [35.5, 44.8], [49.6, 44.8], [57.5, 44.8])
  isOn(1)
  // The bar is as far as the player gets.
  assert.equal(go(w, ...spot(58.2, 51), 5), false)
  visit([57.5, 39.6], [36, 39.6], [33.8, 37], [32.6, 33.6], on(11.4), on(-1))
  isOn(0)
  // Below the high end of the stairs.
  visit([24, 20], [22, 27], [27, 31], [31, 31], [33.5, 27])
  isOn(0)
})

test('in the pub of Tasku somebody stands behind the bar, and guests sit at the tables', () => {
  const { room } = CASES.find((c) => c.room.name === 'tasku')
  const inPub = ({ storey, at: [u, v] }) => storey === 1 && u > 50.6 && v > 36.8
  const bar = room.furniture.find(({ kind }) => kind === 'pubBar')
  assert.ok(room.staff.filter(inPub).some(({ at: [u, v] }) => Math.abs(u - bar.at[0]) < bar.w / 2 && v > bar.at[1] - 1.3 && v < bar.at[1] - 0.4))
  const seats = room.furniture.filter((piece) => inPub(piece) && ['pubTable', 'leatherBooth', 'barStool'].includes(piece.kind))
  const guests = room.guests.filter((guest) => inPub(guest) && guest.seat)
  assert.ok(guests.length >= 6)
  for (const { at } of guests) assert.ok(seats.some((piece) => Math.hypot(piece.at[0] - at[0], piece.at[1] - at[1]) < 1.2), `${at}`)
})

test('in Tasku the player goes up to the gallery, to the closed doors of the hotel and back', () => {
  const { w, city, floor, spot, visit, isOn } = shopper('tasku')
  visit([-12.5, 2], [-9, 3], [-9, 14], [-9, 24], [-12.4, 26.5], [-12.5, 64], [-13, 89.8], [-22, 92], [-22.3, 110], [-20.6, 122], [-14, 148.6], [-8, 147.4], [-6, 146.9], [6.6, 146.9])
  isOn(1)
  assert.equal(go(w, ...spot(11, 151.6), 5), false)
  visit([5.6, 150], [5.2, 158.2])
  isOn(1)
  for (let far = 0, last = w.floor; far <= 1; far += 0.01) {
    const y = city.terrain.walk(...spot(5.02 + 1.3 * far, 158 + 9.3 * far), last)
    assert.ok(Math.abs(y - last) < 0.05, `a step of ${y - last}`)
    last = y
  }
  visit([5.1, 160.6], [6.3, 166.7])
  isOn(1)
  // Neither the glass nor the closed doors let anybody through.
  for (const place of [[9.5, 164], [2.5, 165], [6.8, 171]]) {
    assert.equal(go(w, ...spot(...place), 4), false, `${place}`)
    isOn(1)
  }
  visit([6.2, 166], [5.1, 160.6], [5.2, 158], [5.6, 150], [6.6, 146.9], [-6, 146.9])
  isOn(0)
  visit([-8, 147.4], [-14, 150], [-13, 156])
  // Below the gallery the wall is closed, and the street between the houses is free.
  const under = walkerIn(city)(...spot(3.6, 164))
  assert.equal(go(under, ...spot(5.1, 157), 6), false)
  assert.ok(under.floor < floor)
  assert.equal(go(walkerIn(city)(...spot(0, 162)), ...spot(12, 165.5), 20), true)
})

test('in Eeden the player goes up one escalator and down the other, and out through each entrance', () => {
  const one = CASES.find((c) => c.room.name === 'eeden')
  const { room, ground, spot } = one
  const floor = room.floorAt(ground)
  const { w } = visitor(one, -4)
  const { update } = w
  w.update = (dt) => {
    update.call(w, dt)
    const place = room.frame.local(w.x, w.z)
    const way = carried(room, place, w.floor - floor, dt)
    if (way) [w.x, w.z] = spot(place[0] + way[0], place[1] + way[1])
  }
  const visit = (...places) => {
    for (const place of places) assert.equal(go(w, ...spot(...place), 60), true, `${place} from ${room.frame.local(w.x, w.z)}`)
  }
  const isOn = (k) => assert.ok(Math.abs(w.floor - floor - room.hall.storeys[k].y) < 0.05, `${w.floor - floor}`)
  const isOut = () => assert.equal(w.floor, ground(w.x, w.z))
  const [first, second] = room.hall.escalators
  const lane = ({ at, along: [s, c] }, side, far) => [at[0] + s * far + c * side, at[1] + c * far - s * side]
  visit([3.4, 2.5], [4.2, 16], lane(first, 0.75, -1), lane(first, 0.75, first.run + 1))
  isOn(1)
  // The railing around the opening above the entrance holds a person.
  visit([4, 30.2], [5.2, 27])
  assert.equal(go(w, ...spot(3.8, 24), 5), false)
  isOn(1)
  visit([5.2, 27], [4, 30.2])
  // Along the shops to the hall with the glass roof, and down there.
  visit([3, 32], [2.4, 69.8], [-3, 71], [-20, 70.8], [-33, 72], lane(second, -0.75, second.run + 1.5), lane(second, -0.75, -1))
  isOn(0)
  visit([-49.6, 71], [-63.8, 71.6], [-72, 70.6], [-78, 67.4], [-84.6, 67.2])
  isOut()
  visit([-78, 67.4], [-72, 70.6], [-63.8, 71.6], [-49.6, 73.4], [-37, 75.6], [-12, 78.4], [3.8, 79.6], [6.5, 83.5], [14.3, 96.2], [17.4, 104], [17.3, 112], [17.35, 117.6])
  isOut()
  visit([17.35, 112], [17.4, 104], [14.3, 96.2], [6.5, 83.5], [3.8, 79.6], [2.2, 72], [3.6, 33], [4.2, 16], [3.4, 2.5], [3.4, -4])
  isOut()
})

test('without rooms near, the floors are those of the city', () => {
  const walk = withRoomFloors(() => 5, () => 0)
  assert.equal(walk(0, 0, 5), 5)
})

test('the guests sit on their chairs, move a little and stay at their places', async () => {
  const { room } = CASES.find((c) => c.room.name === 'cruffin')
  const characters = await loadPeople('w1', 'm1', 'w2', 'w4', 'w6', 'm3', 'w9', 'm10', 'm11')
  const people = peopleOf(room, 2, new Cast(characters, rng(3)), wardrobeOf(characters))
  assert.equal(people.length, room.guests.length + room.staff.length)
  const before = people.map(({ motion }) => motion.time)
  const places = people.map(({ x, y, z }) => [x, y, z])
  movePeople(people, 0.1)
  people.forEach((p, i) => {
    assert.ok(p.inside && p.isGuest)
    assert.notEqual(p.motion.time, before[i])
    assert.deepEqual([p.x, p.y, p.z], places[i])
    assert.ok(room.covers(p.x, p.z))
    assert.equal(Boolean(p.character.isTwin), i < room.staff.length || room.guests[i - room.staff.length].isWarm === true)
    assert.equal(p.look.apron ?? false, i < room.staff.length)
    assert.ok(Math.abs(p.y - 2) < ([...room.staff, ...room.guests][i].seat > 0.5 ? 0.25 : 0.12), `${p.y}`)
  })
})

test('the ceiling is above all windows and doors, and the mesh of a room has only real numbers', () => {
  for (const { room } of CASES) {
    for (const { u, w, y, h, sides } of room.openings) for (const { in: { at } } of sides) assert.ok(ceilingAt(room, ...room.frame.local(...at)) + room.baseOf({ y }) >= y + h, `${room.name} ${u} ${w}`)
    // hall.test.js looks at the mesh of a hall.
    if (room.hall) continue
    const builder = new MeshBuilder({ surfaces: true })
    drawShell(builder, room, 2)
    assert.ok([builder.position, builder.normal, builder.color].flat().every(Number.isFinite))
    for (let i = 0; i < builder.normal.length; i += 3) assert.ok(Math.hypot(...builder.normal.slice(i, i + 3)) > 0.5)
  }
})

test('the corners of a room and the floor below its furniture are darker', () => {
  const { room } = CASES.find((c) => c.room.name === 'cruffin')
  const builder = new MeshBuilder({ surfaces: true })
  drawShell(builder, room, 0)
  const floorAt = (u, v) => {
    const [x, z] = room.frame.at(u, v)
    let best = { gap: Infinity }
    for (let i = 0; i < builder.position.length; i += 3) if (builder.position[i + 1] === 0 && builder.surf[(i / 3) * 2] === 1) {
      const gap = Math.hypot(builder.position[i] - x, builder.position[i + 2] - z)
      if (gap < best.gap) best = { gap, light: 1 - builder.surf[(i / 3) * 2 + 1] }
    }
    return best.light
  }
  const open = floorAt(14.6, 2.8)
  assert.ok(floorAt(12.75, 2.75) < open * 0.8)
  assert.ok(floorAt(8.7, 0.5) < open * 0.8)
  assert.ok(floorAt(13, 4.45) < open * 0.8)
})

test('a visitor finds a way from the door to the counter and to each free seat', () => {
  for (const { room, door } of CASES) if (room.visits) {
    const find = waysIn(room, [...furnitureColliders(room), ...peopleColliders(room)])
    const { order, seats } = room.visits
    assert.ok(find([door, 1.1], order.at), room.name)
    for (const { at } of seats) assert.ok(find(order.at, at) && find(at, [door, 1.1]), `${room.name} ${at}`)
  }
})

const FAR = { x: 1e3, z: 1e3 }
/** Somebody who comes into a cafe from a path in front of it. `isSeen` tells whether the player looks at them. */
async function comingIn(name, isSeen = () => false, seed = 11) {
  const { room, ground, city, door } = CASES.find((c) => c.room.name === name)
  const furniture = [...furnitureColliders(room), ...peopleColliders(room)]
  const [character] = await loadPeople('w1')
  const network = connect([{ line: [room.frame.at(-10, -3), room.frame.at(40, -3)], kind: 'footway', crowd: 1, left: 1, right: 1 }].map((path) => ({ ...path, y: ground(...path.line[0]) })))
  const random = rng(5)
  const strollers = new Strollers({ network, walk: city.terrain.walk, random })
  const pool = { strollers, people: [] }
  const wardrobe = wardrobeOf([character])
  const crowd = { pool, wardrobe, drawing: { sees: () => isSeen() } }
  const visits = new Visits({ room, floor: room.floorAt(ground), colliders: furniture, walk: city.terrain.walk, random: rng(seed) })
  visits.update(10, FAR, crowd)
  const [x, z] = room.frame.at(door - 1.3, -3)
  const passer = Object.assign(strollers.create(new Cast([character], random).choose({ x, z }), network.edges[0], door + 10))
  pool.people.push(passer)
  return { room, door, furniture, pool, crowd, visits, passer, wardrobe, character }
}

test('a passer-by comes in, orders, sits down without coat and hat and goes back to the street, and does not walk through the furniture', async () => {
  const { room, furniture, pool, crowd, visits, passer, character } = await comingIn('cruffin')
  const player = { x: room.frame.at(14.2, 2.4)[0], z: room.frame.at(14.2, 2.4)[1] }
  const seen = { sat: 0, cup: 0, inside: 0, warm: 0 }
  for (let i = 0; i < 30 * 400 && (i < 60 || visits.person); i++) {
    // The player stands on the way from the door to the counter.
    visits.update(1 / 30, visits.person?.inside ? player : FAR, crowd)
    await null
    const p = visits.person
    if (!p) continue
    assert.equal(p, passer)
    assert.equal(visits.colliders.length, room.frame.local(p.x, p.z)[1] >= -1.6 ? 1 : 0)
    const isSitting = ['sit', 'dine', 'sip', 'bite'].some((act) => p.character.acts[act]?.includes(p.motion.clip))
    if (p.inside) seen.inside++
    if (isSitting) seen.sat++
    if (p.act === 'drink') seen.cup++
    if (p.character.isTwin) {
      seen.warm++
      assert.ok(p.inside)
    }
    if (p.inside && visits.steps[0]?.to) assert.ok(furniture.every((c) => (c.ring ? !inside(c.ring, p.x, p.z) : Math.hypot(p.x - c.x, p.z - c.z) > c.r)), `${room.frame.local(p.x, p.z)}`)
  }
  assert.ok(seen.inside > 0 && seen.cup > 0 && seen.sat > 30 * 20 && seen.warm > 30 * 20, JSON.stringify(seen))
  assert.equal(visits.person, null)
  assert.deepEqual(pool.people, [passer])
  assert.equal(passer.inside, false)
  assert.equal(passer.character, character)
  assert.ok(room.frame.local(passer.x, passer.z)[1] < -2)
})

test('a visitor has a cup on the table only while sitting there', async () => {
  // Each free seat in Karlova Kohv is at a table.
  const { crowd, visits } = await comingIn('karlova', () => false, 3)
  const seen = { meal: 0, other: 0 }
  for (let i = 0; i < 30 * 400 && (i < 60 || visits.person); i++) {
    visits.update(1 / 30, FAR, crowd)
    await null
    if (!visits.person) continue
    const { meal, steps, motion } = { ...visits.person, steps: visits.steps }
    if (meal) seen.meal++
    else seen.other++
    if (meal) assert.ok(steps[0].act !== 'walk' && !steps[0].to)
    if (/^(dine|sip)/.test(motion.clip) && motion.fade === 1) assert.ok(meal || steps[0].slide)
  }
  assert.ok(seen.meal > 30 * 20 && seen.other > 30 * 10, JSON.stringify(seen))
  assert.equal(visits.person, null)
})

test('nobody changes the clothes while the player looks', async () => {
  let isSeen = true
  const { crowd, visits, passer, character } = await comingIn('cruffin', () => isSeen)
  const step = () => { visits.update(1 / 30, FAR, crowd) }
  for (let i = 0; i < 30 * 400; i++) {
    step()
    await null
    assert.equal(passer.character, character)
  }
  isSeen = false
  for (let i = 0; i < 30 * 300 && visits.person; i++) step()
  assert.equal(visits.person, null)
})

for (const name of ['cruffin', 'karlova', 'werner']) {
  /** A player at `from`, and a visitor who has come so far that `until` is true. `at.nearest` is how near the two come to each other. */
  const meeting = async (from, until) => {
    const made = await comingIn(name)
    const one = CASES.find((c) => c.room.name === name)
    const { w } = visitor(one, from)
    const { collidersAround } = w.world
    const { visits, crowd, room } = made
    w.world.collidersAround = (x, z) => [...visits.colliders, ...peopleColliders(room), ...collidersAround(x, z)]
    const depth = () => (visits.person ? room.frame.local(visits.person.x, visits.person.z)[1] : -9)
    const gap = () => (visits.person && depth() > -1.6 ? Math.hypot(visits.person.x - w.x, visits.person.z - w.z) : Infinity)
    const at = { nearest: Infinity }
    const step = (goal) => {
      w.held.clear()
      if (goal && Math.hypot(goal[0] - w.x, goal[1] - w.z) > 0.3) {
        w.held.add('KeyW')
        w.yaw = Math.atan2(w.x - goal[0], w.z - goal[1])
      }
      visits.update(1 / 30, w, crowd)
      w.update(1 / 30)
      at.nearest = Math.min(at.nearest, gap())
    }
    for (let i = 0; i < 30 * 300 && !until(depth(), visits); i++) step(null)
    assert.ok(until(depth(), visits), 'the visitor came to the door')
    return { ...made, w, step, at, depth, spot: one.at }
  }

  test(`${name}: a player who goes out meets a visitor in the doorway, does not walk through and gets out`, async () => {
    const { w, step, at, room, spot, visits } = await meeting(2.6, (v) => v > -0.9)
    for (let i = 0; i < 30 * 25 && room.frame.local(w.x, w.z)[1] > -2; i++) step(spot(-2.6))
    assert.ok(room.frame.local(w.x, w.z)[1] <= -2, `${room.frame.local(w.x, w.z)}`)
    assert.ok(at.nearest > 0.45, `${at.nearest}`)
    for (let i = 0; i < 30 * 60 && !(visits.person.inside && visits.steps[0].act === 'talk'); i++) step(room.frame.at(-4, -6))
    assert.equal(visits.steps[0].act, 'talk', 'the visitor comes in after that')
  })

  test(`${name}: a player who comes in meets a visitor who goes out, does not walk through and gets in`, async () => {
    let wasInside = false
    const { w, step, at, room, spot, visits } = await meeting(-4, (v, { person, steps }) => {
      wasInside ||= Boolean(person?.inside) && steps[0]?.act === 'talk'
      return wasInside && v < 0.9 && v > 0
    })
    for (let i = 0; i < 30 * 30 && room.frame.local(w.x, w.z)[1] < 2; i++) step(spot(2.6))
    assert.ok(room.frame.local(w.x, w.z)[1] >= 2, `${room.frame.local(w.x, w.z)}`)
    assert.ok(at.nearest > 0.45, `${at.nearest}`)
    for (let i = 0; i < 30 * 90 && visits.person; i++) step(room.frame.at(...room.visits.order.at.map((v, k) => v - (k ? 1.2 : 0))))
    // A comparison would print the person with the whole crowd, and that needs more memory than the computer has.
    assert.ok(!visits.person, `the visitor stays at ${visits.person && room.frame.local(visits.person.x, visits.person.z)} with the player at ${room.frame.local(w.x, w.z)}`)
  })
}

test('only the room near the player stays in memory', () => {
  const [cruffin, karlova, tasku] = ['cruffin', 'karlova', 'tasku'].map((name) => ROOMS.find((room) => room.name === name))
  const from = (player, near) => {
    const rooms = new Rooms({ scene: new THREE.Group(), tiles: { roomFronts: () => [] }, materials: {}, field: {} })
    const freed = []
    for (const room of [cruffin, karlova, tasku]) {
      const model = { room, isReady: room !== near, group: new THREE.Group(), doors: [], colliders: [], dispose: () => freed.push(room.name), move() {}, hang() {} }
      rooms.models.set(room, model)
      rooms.scene.add(model.group)
    }
    rooms.update(0, { x: player[0], z: player[1], free: true })
    assert.equal(rooms.scene.children.length, 3 - freed.length)
    assert.equal(rooms.models.size, 3 - freed.length)
    return freed
  }
  const before = karlova.frame.at(4.95, -5)
  assert.deepEqual(from(before), ['cruffin', 'tasku'])
  // While the near room is not ready, the other one on the square stays.
  assert.deepEqual(from(before, karlova), ['tasku'])
  assert.deepEqual(from([1e4, 1e4]), ['cruffin', 'karlova', 'tasku'])
})
