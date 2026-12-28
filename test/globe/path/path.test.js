import test from 'node:test'
import assert from 'node:assert/strict'
import { onRing, waitingAt } from '../../../src/globe/path/Gathering.js'
import { GuideLight } from '../../../src/globe/path/GuideLight.js'
import * as THREE from 'three'
import { Lead } from '../../../src/globe/path/Lead.js'
import { onEight } from '../../../src/globe/path/Otters.js'
import { Glance } from '../../../src/globe/path/Glance.js'
import { Guide } from '../../../src/globe/path/Guide.js'
import { LANTERNS, WAY } from '../../../src/globe/path/way.js'
import { AWAKE_LINE, STAGES } from '../../../src/globe/wake/stages.js'
import { STAND } from '../../../src/carriage/route.js'
import { ROPE } from '../../../src/globe/square/plan.js'
import { TREE, place } from '../../../src/square/layout.js'
import { addMarket } from '../../../src/square/market/market.js'
import { addRink } from '../../../src/square/rink.js'
import { addFountain, addLanterns } from '../../../src/square/props.js'
import { createContext } from '../../../src/tiles/buildTile.js'
import { distanceToSegment, inside } from '../../../src/geo/polygon.js'
import { bellFramePlaces } from '../../../src/globe/festive/bellFrame.js'
import { go, walkerIn } from '../../support/walk.js'
import { globe } from '../globe.js'

const PLACES = Object.fromEntries(STAGES.map(({ id }, i) => [id, { x: i * 100, y: 0, z: 0 }]))
const lengthOf = (points) => points.slice(1).reduce((sum, p, i) => sum + away(p, points[i]), 0)
const FAR = { x: 50, z: 80 }
const away = ([a, b], [x, z]) => Math.hypot(a - x, b - z)
const run = (seconds, step) => { for (let t = 0; t < seconds; t += 0.1) step(0.1) }

test('one beam stands in the town, at the place whose turn it is', () => {
  const guideLight = new GuideLight(PLACES)
  const footOf = () => guideLight.mesh.material.uniforms.foot.value.x
  const [first, second] = STAGES
  run(4, (dt) => guideLight.update(dt, first, null, 0, FAR, false))
  assert.deepEqual([guideLight.mesh.visible, footOf()], [true, 0])
  run(4, (dt) => guideLight.update(dt, null, 1, 0, FAR, false))
  assert.equal(guideLight.mesh.visible, false, 'no beam stands in the first seconds of a wave')
  run(0.5, (dt) => guideLight.update(dt, second, null, 0, FAR, false))
  assert.deepEqual([guideLight.mesh.visible, footOf()], [true, 100])
  run(4, (dt) => guideLight.update(dt, null, null, 0, FAR, false))
  assert.equal(guideLight.mesh.visible, false, 'no beam stands when all is awake')
})

test('the beam does not jump while it is still seen at the old place', () => {
  const guideLight = new GuideLight(PLACES)
  run(4, (dt) => guideLight.update(dt, STAGES[0], null, 0, FAR, false))
  guideLight.update(0.1, STAGES[1], null, 0, FAR, false)
  assert.equal(guideLight.mesh.material.uniforms.foot.value.x, 0)
  run(6, (dt) => guideLight.update(dt, STAGES[1], null, 0, FAR, false))
  assert.equal(guideLight.mesh.material.uniforms.foot.value.x, 100)
})

test('a line tells where to go, stays long enough to read, and comes again', () => {
  const lead = new Lead()
  const turn = STAGES[1]
  lead.update(0.1, { turn, away: 160 })
  assert.equal(lead.text, turn.lead)
  run(8, (dt) => lead.update(dt, { turn, away: 160 }))
  assert.equal(lead.text, turn.lead)
  run(6, (dt) => lead.update(dt, { turn, away: 160 }))
  assert.equal(lead.text, '')
  lead.tell()
  lead.update(0.1, { turn, away: 160 })
  assert.equal(lead.text, turn.lead, 'the button shows it again')
  run(77, (dt) => lead.update(dt, { turn, away: 160 }))
  assert.equal(lead.text, turn.lead, 'it comes by itself for a player who has not found the place')
})

test('no line covers a wave or the offer at the place', () => {
  const lead = new Lead()
  const turn = STAGES[1]
  lead.update(0.1, { turn, away: 160, isBusy: true })
  assert.equal(lead.text, '')
  lead.update(0.1, { turn, away: 5 })
  assert.equal(lead.text, '')
  lead.update(0.1, { turn, away: 5, isFlying: true })
  assert.match(lead.text, /fly to the ground/)
  lead.update(0.1, { turn: null })
  assert.equal(lead.text, AWAKE_LINE)
})

const IDS = STAGES.map(({ id }) => id)

test('the way is one line from the start to the ruins, and no part of it is longer than 170 m', () => {
  assert.deepEqual(Object.keys(WAY), IDS)
  IDS.slice(1).forEach((id, i) => assert.deepEqual(WAY[id][0], WAY[IDS[i]].at(-1)))
  for (const id of IDS) assert.ok(lengthOf(WAY[id]) < 170, `${id}: ${lengthOf(WAY[id]).toFixed()} m`)
  // The key works 7 m from the rope, and a player stops a step before the end of the line.
  const [x, , z] = bellFramePlaces(globe().terrain.ground).rope
  for (const [id, rope] of [['square', place(ROPE.u, ROPE.v)], ['ruins', [x, z]]]) assert.ok(away(WAY[id].at(-1), rope) < 5.5, `${id}: ${away(WAY[id].at(-1), rope).toFixed(1)} m`)
})

test('the lanterns stand along the way without a large gap, from the head of Kaarsild on', () => {
  assert.deepEqual(Object.keys(LANTERNS), IDS)
  const lamps = Object.values(LANTERNS).flat()
  for (const [i, lamp] of lamps.slice(1).entries()) assert.ok(away(lamp, lamps[i]) < 32, `the gap after ${lamps[i]} is ${away(lamp, lamps[i]).toFixed(1)} m`)
})

function visitor() {
  const city = globe()
  const square = { ...createContext(), stands: [] }
  for (const add of [addFountain, addMarket, addLanterns]) add(square, city.terrain.ground)
  addRink(square, new THREE.Group(), null, city.terrain.ground)
  city.magic.square(square, { children: [] })
  const [x, z] = place(TREE.u, TREE.v)
  square.colliders.push({ x, z, r: TREE.radius + 0.4 })
  const w = walkerIn(city, { near: true })(...WAY.bridge[0])
  const { collidersAround } = w.world
  // The horse waits here with its carriage.
  const carriage = { x: STAND[0], z: STAND[1], r: 1.6 }
  w.world.collidersAround = (x, z) => [...collidersAround(x, z), ...square.colliders, carriage]
  return w
}

test('a player can walk along the whole way to each place', () => {
  const w = visitor()
  for (const [id, points] of Object.entries(WAY)) for (const [x, z] of points) assert.ok(go(w, x, z, 60), `the way to ${id} stops at ${w.x.toFixed(1)}, ${w.z.toFixed(1)} before ${x}, ${z}`)
})

test('nobody at the great bell waits or dances in a pillar or in the frame', () => {
  const around = walkerIn(globe(), { near: true })(...onRing(0)).world.collidersAround
  const gap = ([x, z], { ring, from, to, x: cx, z: cz, r }) => {
    if (from) return distanceToSegment(x, z, from, to) - r
    if (!ring) return away([x, z], [cx, cz]) - r
    return (inside(ring, x, z) ? -1 : 1) * Math.min(...ring.map((p, i) => distanceToSegment(x, z, p, ring[(i + 1) % ring.length])))
  }
  const clear = (at) => Math.min(...around(...at).map((one) => gap(at, one)))
  // Half of a figure is 0.45 m wide.
  for (let a = 0; a < Math.PI * 2; a += 0.05) assert.ok(clear(onRing(a)) > 0.6, `at ${a.toFixed(2)} are ${clear(onRing(a)).toFixed(2)} m`)
  for (let k = 0; k < 12; k++) assert.ok(clear(waitingAt(k)) > 0.6, `${k} has ${clear(waitingAt(k)).toFixed(2)} m`)
})

test('the view and the bird stay on this side of a corner after the garland, and no house hides them', () => {
  const { buildingLookup } = globe()
  const isWall = (x, z) => buildingLookup.at(x, z).some(({ ring }) => inside(ring, x, z))
  const guide = new Guide(WAY, () => 0, isWall)
  // A player can press the key some metres before the end of the way.
  for (const [x, z] of [WAY.ruutli.at(-1), [-31, -97], [-29.5, -92.5]]) {
    const [ax, az] = guide.ahead('university', { x, z }, 12)
    assert.ok(away([ax, az], [x, z]) > 3, `${ax}, ${az}`)
    for (let t = 0; t <= 1; t += 0.02) assert.equal(isWall(x + (ax - x) * t, z + (az - z) * t), false, `from ${x}, ${z} to ${ax.toFixed(1)}, ${az.toFixed(1)}`)
  }
})

test('the bird stays before the player, waits for one who stands, and comes back to one who looks away', () => {
  const guide = new Guide(WAY, () => 0)
  const [stage] = STAGES.slice(1)
  const line = guide.lines[stage.id].line
  const player = { x: 0, y: 1.7, z: 0, yaw: 0 }
  let lost = 0
  for (let s = 0; s < line.length; s += 0.19) {
    const [[x, z], [ax, az]] = [line.at(s), line.at(s + 3)]
    Object.assign(player, { x, z, ...(line.length - s > 3 && { yaw: Math.atan2(x - ax, z - az) }) })
    guide.update(0.1, stage, player)
    const d = away([guide.at.x, guide.at.z], [x, z])
    assert.ok(d < 16, `the bird is ${d.toFixed(1)} m away after ${s.toFixed()} m`)
    lost = -(guide.at.x - x) * Math.sin(player.yaw) - (guide.at.z - z) * Math.cos(player.yaw) > 0 ? 0 : lost + 0.1
    assert.ok(lost < 3, 'the bird is behind the player')
  }
  const [x, z] = line.at(40)
  Object.assign(player, { x, z })
  run(20, (dt) => guide.update(dt, stage, player))
  assert.ok(away([guide.at.x, guide.at.z], [x, z]) < 14)
  // Back to the way: within four seconds the bird is in the view.
  const [bx, bz] = line.at(30)
  player.yaw = Math.atan2(x - bx, z - bz)
  let isSeen = false
  run(5, (dt) => { guide.update(dt, stage, player); isSeen ||= -(guide.at.x - x) * Math.sin(player.yaw) - (guide.at.z - z) * Math.cos(player.yaw) > 2 })
  assert.equal(isSeen, true)
  guide.update(0.1, null, player)
  assert.equal(guide.isThere, false)
})

test('the view turns to a place after a press, and the first move of the player ends that', () => {
  const walker = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, held: new Set(), push: null }
  const glance = new Glance(walker)
  glance.to([-10, 0, 0])
  run(4, (dt) => glance.update(dt))
  assert.ok(Math.abs(walker.yaw - Math.PI / 2) < 0.02)
  assert.equal(glance.isTurning, false)
  glance.to([10, 0, 0])
  glance.update(0.1)
  walker.yaw += 0.2
  const { yaw } = walker
  run(2, (dt) => glance.update(dt))
  assert.equal(walker.yaw, yaw)
})

test('the otters skate on the river, in the district that the lantern wakes', () => {
  const { terrain } = globe()
  for (let a = 0; a < Math.PI * 2; a += 0.05) {
    const [x, z] = onEight(a)
    assert.ok(terrain.bed(x, z) < terrain.level && Math.abs(terrain.walk(x, z, terrain.level) - terrain.level) < 0.3, `there is no ice at ${x.toFixed(1)}, ${z.toFixed(1)}`)
  }
})
