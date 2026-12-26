import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { baseOf, createContext } from '../src/tiles/buildTile.js'
import { facesSquare } from '../src/city/building.js'
import * as townHall from '../src/city/townHall.js'
import { inside } from '../src/geo/polygon.js'
import { Cast } from '../src/people/cast.js'
import { Crowd } from '../src/people/crowd.js'
import { rng } from '../src/random.js'
import { CRIB, FOUNTAIN, GARLANDS, GLASS_HOUSES, GLASS_ROOM, LANTERNS, RINK, SEAT_STEPS, TREE, place } from '../src/square/layout.js'
import { addMarket } from '../src/square/market/market.js'
import { clearOf } from '../src/people/obstacles.js'
import { addFountain, addLanterns, addLightStrings } from '../src/square/props.js'
import { propFrame } from '../src/square/propFrame.js'
import { addRink, rinkLevel, rinkPoint } from '../src/square/rink.js'
import { lightStringAnchors } from '../src/square/square.js'
import { trimTree } from '../src/square/tree.js'
import { VIEWS } from '../src/views.js'
import { loadCity } from './centre.js'
import { go, walkerIn } from './support/walk.js'

const city = loadCity()
const { ground, walk } = city.terrain
const EYE = 1.68
const on = (u, v) => ground(...place(u, v))
const near = (actual, expected, tolerance, label) => assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual}, expected ${expected}`)

/** Every point that a builder makes, as [x, y, z]. */
function pointsOf(ctx) {
  const out = []
  for (const { position } of Object.values(ctx.builders)) for (let i = 0; i < position.length; i += 3) out.push(position.slice(i, i + 3))
  return out
}
function built(add, ...rest) {
  const ctx = createContext()
  add(ctx, ...rest)
  return { ctx, points: pointsOf(ctx) }
}
const lowestBeside = (points, x, z, reach) => points.reduce((low, p) => (Math.hypot(p[0] - x, p[2] - z) < reach ? Math.min(low, p[1]) : low), Infinity)

test('the square slopes to the river like the real one', () => {
  // The lidar model of the Land Board on the middle axis, in metres from the zero of the game.
  const real = [[-30, 0.2], [0, -0.7], [25, -1.35], [50, -1.92], [80, -2.55], [110, -3.2], [130, -3.46], [150, -3.65], [160, -3.67]]
  for (const [u, h] of real) near(on(u, 0), h, 0.15, `u=${u}`)
})

test('the paving of the square has no bumps', () => {
  for (let u = -28; u < 130; u += 2) for (let v = -14; v <= 14; v += 2) {
    near(on(u, v), (on(u - 2, v) + on(u + 2, v)) / 2, 0.06, `along at u=${u} v=${v}`)
    near(on(u, v), (on(u, v - 2) + on(u, v + 2)) / 2, 0.06, `across at u=${u} v=${v}`)
  }
})

test('a person at the town end of Kaarsild sees the foot of the tree', () => {
  const { from, to, heights } = city.decks.find((d) => d.name === 'Kaarsild')
  const foot = place(TREE.u, TREE.v)
  const far = ([x, z]) => Math.hypot(x - foot[0], z - foot[1])
  const [end, deck] = far(from) < far(to) ? [from, heights[0]] : [to, heights.at(-1)]
  const [eye, goal] = [deck + EYE, ground(...foot) + 0.05]
  for (let i = 1; i < 400; i++) {
    const t = i / 400
    const [x, z] = [0, 1].map((k) => end[k] + (foot[k] - end[k]) * t)
    assert.ok(ground(x, z) < eye + (goal - eye) * t, `the ground hides the tree ${((1 - t) * far(end)).toFixed(0)} m before it`)
    assert.ok(!city.buildingLookup.at(x, z).some((b) => inside(b.ring, x, z)), 'no house stands between them')
  }
})

/** The corners of a prop of the market on the ground. */
const cornersOf = ({ u, v, front: [du, dv], length = 0.96, width = 0.76 }) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, d]) => place(u + (dv * s * length + du * d * width) / 2, v + (dv * d * width - du * s * length) / 2))

test('the glass houses, the room and the steps have no gap below, and their high end is on the right', () => {
  const { points } = built(addMarket, ground)
  for (const prop of [...GLASS_HOUSES, GLASS_ROOM, SEAT_STEPS]) {
    const corners = cornersOf(prop)
    const floor = Math.max(...corners.map((c) => ground(...c)))
    corners.forEach(([x, z], i) => {
      const low = lowestBeside(points, x, z, 0.3)
      assert.ok(low <= ground(x, z) + 0.05, `u=${prop.u}, corner ${i}: ${low - ground(x, z)} m above the ground`)
      if (!prop.high) return
      const top = points.reduce((high, p) => (Math.hypot(p[0] - x, p[2] - z) < 0.12 ? Math.max(high, p[1]) : high), -Infinity)
      near(top - floor, i === 1 || i === 2 ? prop.high : prop.low, 0.2, `u=${prop.u}, corner ${i}`)
    })
  }
})

test('the pavilion has room to walk between its posts, and the dome closes above the garlands', () => {
  const { ctx, points } = built(addMarket, ground)
  const [x, z] = place(GARLANDS.u, GARLANDS.v)
  const above = points.filter((p) => Math.hypot(p[0] - x, p[2] - z) < GARLANDS.radius + 0.1).map((p) => p[1] - ground(x, z))
  near(above.reduce((a, b) => Math.max(a, b)), 8.25, 0.3, 'top of the dome')
  const free = clearOf(ctx.colliders, 0.28)
  const gaps = Array.from({ length: 8 }, (_, k) => (k / 8) * Math.PI * 2)
  for (const a of gaps) assert.ok(free(x + Math.sin(a) * GARLANDS.radius, z + Math.cos(a) * GARLANDS.radius, ground(x, z)), `gap ${a}`)
})

test('the paths over the square are free of the market', () => {
  const { ctx } = built(addMarket, ground)
  trimTree(ctx, ground)
  const free = clearOf(ctx.colliders, 0.8)
  for (const [u, v] of [[14.5, -5], [14.5, 5], [13, 13], [40, -9.4], [58, -7], [71, -7.6], [71, 5.6], [55, 0], [38, 14.6]]) assert.ok(free(...place(u, v), 0), `u=${u} v=${v}`)
})

test('the player keeps away from the desk before a glass house', () => {
  const { ctx } = built(addMarket, ground)
  const free = clearOf(ctx.colliders, 0.35)
  for (const { u, v, front, length, width } of GLASS_HOUSES) {
    const f = propFrame(u, v, ...front)
    // The desk is 1.2 m long and 0.68 m deep, and here each side has 0.2 m more.
    for (let s = -0.05; s <= 1.55; s += 0.1) for (let d = 0.21; d <= 1.29; d += 0.09) {
      const [x, , z] = f.at(s - length / 2, 0, width / 2 + d)
      assert.ok(!free(x, z), `${s} m along and ${d} m before the house at u ${u}`)
    }
  }
})

test('the crib stands beside the tree and looks to the river', () => {
  const u = CRIB.u - TREE.u
  assert.ok(u > TREE.radius && u < TREE.radius + 1.5)
  assert.ok(CRIB.front[0] > 0.9)
})

test('each lantern stands on its own ground', () => {
  const { ctx, points } = built(addLanterns, ground)
  LANTERNS.forEach(({ u, v }, i) => {
    const [x, z] = place(u, v)
    near(lowestBeside(points, x, z, 0.3), ground(x, z), 0.02, `lantern at u=${u} v=${v}`)
    near(ctx.field.lights[i].y, ground(x, z) + 3.6, 0.02, `light at u=${u} v=${v}`)
  })
})

test('the tree stands on the ground, and letters hang where a child can reach them', () => {
  const { ctx, points } = built(trimTree, ground)
  const [x, z] = place(TREE.u, TREE.v)
  const low = lowestBeside(points, x, z, 0.3)
  assert.ok(low <= ground(x, z) && low > ground(x, z) - 0.4, `the trunk starts at ${low - ground(x, z)}`)
  const top = Math.max(...ctx.builders.glow.position.filter((_, i) => i % 3 === 1))
  near(top - ground(x, z), TREE.height + 1.27, 0.1, 'the star')
  const letters = pointsOf({ builders: { fabric: ctx.builders.fabric } }).map((p) => p[1] - ground(x, z))
  assert.ok(Math.min(...letters) > 0)
  assert.ok(letters.filter((h) => h < 1.3).length > 500)
})

test('the ice is level, lies above the ground and has no gap below its edge', () => {
  const group = new THREE.Group()
  const { ctx, points } = built(addRink, group, null, ground)
  const level = rinkLevel(ground)
  group.updateMatrixWorld(true)
  const ice = group.children[0]
  const { position } = ice.geometry.attributes
  for (let i = 0; i < position.count; i++) near(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(ice.matrixWorld).y, level, 1e-3, 'ice')
  for (let r = 0; r <= 1; r += 0.1) for (let a = 0; a < 6.28; a += 0.1) {
    const h = on(RINK.u + Math.cos(a) * RINK.ru * r, RINK.v + Math.sin(a) * RINK.rv * r)
    assert.ok(h < level && h > level - 1.2, `ground ${h} below ice ${level}`)
  }
  for (let a = 0; a < 6.28; a += 0.1) {
    const [x, z] = rinkPoint(a, 0.1)
    const low = lowestBeside(points, x, z, 0.8)
    assert.ok(low < ground(x, z), `the edge ends ${low - ground(x, z)} m above the ground`)
  }
  for (const c of ctx.field.lights) assert.ok(c.y > level + 0.5)
})

test('the fountain stands on the level of the ice', () => {
  const { points } = built(addFountain, ground)
  const [x, z] = place(FOUNTAIN.u, FOUNTAIN.v)
  near(lowestBeside(points, x, z, FOUNTAIN.radius + 0.2), rinkLevel(ground), 0.1, 'foot of the fountain')
})

test('the player climbs from the square onto the ice and skaters are on it', () => {
  const player = walkerIn(city)(...place(8, 0))
  near(player.floor, on(8, 0), 0.01, 'start')
  assert.ok(go(player, ...place(-2, 0), 20), 'the player reaches the ice')
  near(player.floor, rinkLevel(ground), 0.01, 'player on the ice')
  assert.ok(go(player, ...place(8, 0), 20), 'the player comes back')
  near(player.floor, on(8, 0), 0.02, 'player on the square')

  const clips = { walk: { row: 0, frames: 30, duration: 1, speed: 1.2 }, idle: { row: 31, frames: 60, duration: 2, speed: 0 } }
  const character = { id: 'a', age: 'adult', clips, acts: { walk: ['walk'], idle: ['idle'] } }
  const crowd = new Crowd({ vendors: [], colliders: [], ground, walk, ice: rinkLevel(ground) }, new Cast([character], rng(1)))
  for (let i = 0; i < 60; i++) crowd.update(i / 30, 1 / 30, { x: 1e6, z: 0 })
  for (const p of crowd.people) {
    if (p.kind === 'skate') near(p.y, rinkLevel(ground), 0.02, 'skater')
    if (p.kind === 'stand') near(p.y, ground(p.x, p.z), 0.01, 'visitor')
  }
})

test('the light strings keep their height above the street', () => {
  const anchors = lightStringAnchors(city)
  assert.ok(anchors.length > 8)
  for (const ends of anchors) for (const [x, y, z] of ends) assert.ok(y - ground(x, z) > 8.5 && y - ground(x, z) < 12, `${y - ground(x, z)} m`)
  const { ctx } = built(addLightStrings, new THREE.Group(), anchors)
  const { position } = ctx.bulbs
  for (let i = 0; i < position.length; i += 3) assert.ok(position[i + 1] > ground(position[i], position[i + 2]) + 4)
})

test('the town hall and the houses of the square stand on the street in front of them', () => {
  const hall = city.landmarks.find((l) => l.module === townHall)
  const { points } = built(townHall.build, hall)
  const [x, z] = place(-33, 0)
  near(lowestBeside(points, x, z, 3), ground(x, z), 0.5, 'steps of the town hall')
  for (const [px, pz] of hall.ring) assert.ok(lowestBeside(points, px, pz, 0.4) < ground(px, pz), 'corner of the town hall')
  const houses = city.buildings.filter((b) => b.ring.some((_, i) => facesSquare(b.ring, i)))
  assert.ok(houses.length > 8)
  for (const house of houses) {
    const base = baseOf(house, ground)
    const heights = house.ring.map(([a, b]) => ground(a, b))
    // A survey roof has the height of the lowest floor as its base, and that floor can lie below the street.
    const cellar = house.roof ? 1.3 : 0.1
    assert.ok(base >= Math.min(...heights) - cellar && base <= Math.max(...heights) + 0.1, `${house.street} ${house.number}: base ${base}, ground ${Math.min(...heights)} to ${Math.max(...heights)}`)
  }
})

test('the views of the square have the eyes of a person who stands there', () => {
  for (const name of ['From the river', 'Christmas tree', 'Market', 'Ice rink', 'Leaning House', 'Rüütli street', 'Kaarsild']) {
    const { from: [x, y, z] } = VIEWS.find((v) => v.name === name)
    near(y - walk(x, z, y - EYE), EYE, 0.15, name)
  }
})
