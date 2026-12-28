import test from 'node:test'
import assert from 'node:assert/strict'
import { ASIDE, besidePlayer, onRing, waitingAt } from '../../../src/globe/path/Gathering.js'
import { Bird } from '../../../src/globe/path/Bird.js'
import { GuideLight } from '../../../src/globe/path/GuideLight.js'
import * as THREE from 'three'
import { Line } from '../../../src/globe/path/Line.js'
import { Lead } from '../../../src/globe/path/Lead.js'
import { onEight } from '../../../src/globe/path/Otters.js'
import { Glance } from '../../../src/globe/path/Glance.js'
import { Guide } from '../../../src/globe/path/Guide.js'
import { Route } from '../../../src/globe/path/Route.js'
import { TrailLights } from '../../../src/globe/path/TrailLights.js'
import { LANTERNS, WAY } from '../../../src/globe/path/way.js'
import { AWAKE_LINE, STAGES } from '../../../src/globe/wake/stages.js'
import { STAND } from '../../../src/carriage/route.js'
import { ROPE } from '../../../src/globe/square/plan.js'
import { TREE, place } from '../../../src/square/layout.js'
import { addMarket } from '../../../src/square/market/market.js'
import { addRink } from '../../../src/square/rink.js'
import { addFountain, addLanterns } from '../../../src/square/props.js'
import { createContext } from '../../../src/tiles/buildTile.js'
import { inside } from '../../../src/geo/polygon.js'
import { bellFramePlaces } from '../../../src/globe/festive/bellFrame.js'
import { go, walkerIn } from '../../support/walk.js'
import { gapTo } from '../clearance.js'
import { globe } from '../globe.js'

const PLACES = Object.fromEntries(STAGES.map(({ id }, i) => [id, { x: i * 100, y: 0, z: 0 }]))
const lengthOf = (points) => points.slice(1).reduce((sum, p, i) => sum + away(p, points[i]), 0)
const FAR = { x: 50, z: 80 }
const away = ([a, b], [x, z]) => Math.hypot(a - x, b - z)
const run = (seconds, step) => { for (let t = 0; t < seconds; t += 0.1) step(0.1) }

test('one beam stands in the town, at the place to which the way leads', () => {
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
  lead.update(0.1, { turn, isNext: true, away: 160 })
  assert.equal(lead.text, turn.lead)
  run(8, (dt) => lead.update(dt, { turn, away: 160 }))
  assert.equal(lead.text, turn.lead)
  run(6, (dt) => lead.update(dt, { turn, away: 160 }))
  assert.equal(lead.text, '')
  lead.tell()
  lead.update(0.1, { turn, away: 160 })
  assert.equal(lead.text, turn.elsewhere, 'the button shows it again, for a player who does not come from the place before')
  run(77, (dt) => lead.update(dt, { turn, isNext: true, away: 160 }))
  assert.equal(lead.text, turn.lead, 'it comes by itself for a player who has not found the place')
  lead.update(0.1, { turn: STAGES[4], away: 160 })
  assert.equal(lead.text, STAGES[4].elsewhere, 'a new place has its own line at once')
})

test('a player who starts near the first place reads what to do there', () => {
  const lead = new Lead()
  lead.update(0.1, { turn: STAGES[0], isNext: true, away: 10.5 })
  assert.equal(lead.text, STAGES[0].lead)
})

test('no line covers a wave or the offer at the place', () => {
  const lead = new Lead()
  const turn = STAGES[1]
  lead.update(0.1, { turn, away: 160, isBusy: true })
  assert.equal(lead.text, '')
  lead.update(0.1, { turn: null, isBusy: true, news: 'The bell' })
  assert.equal(lead.text, 'The bell')
  lead.update(0.1, { turn, away: 5, isHere: true })
  assert.equal(lead.text, '')
  lead.update(0.1, { turn, away: 5, isHere: true, isFlying: true })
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
  const clear = (at) => Math.min(...around(...at).map((one) => gapTo(one, ...at)))
  // Half of a figure is 0.45 m wide.
  for (let a = 0; a < Math.PI * 2; a += 0.05) assert.ok(clear(onRing(a)) > 0.6, `at ${a.toFixed(2)} are ${clear(onRing(a)).toFixed(2)} m`)
  for (let a = 0; a < Math.PI * 2; a += 0.05) assert.ok(clear(onRing(a, ASIDE)) > 0.45, `closer to the bell at ${a.toFixed(2)} are ${clear(onRing(a, ASIDE)).toFixed(2)} m`)
  for (let k = 0; k < 12; k++) assert.ok(clear(waitingAt(k)) > 0.6, `${k} has ${clear(waitingAt(k)).toFixed(2)} m`)
})

test('no dancer goes through a player who stands at the rope', () => {
  const [x, z] = WAY.ruins.at(-1)
  for (let a = 0; a < Math.PI * 2; a += 0.05) assert.ok(away(besidePlayer(a, { x, z }), [x, z]) > 0.5)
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

test('the bird flies far ahead through the door of the ruins, although the outline of the building goes across it', () => {
  const { buildingLookup } = globe()
  const guide = new Guide(WAY, () => 0, (x, z) => buildingLookup.at(x, z).some(({ ring }) => inside(ring, x, z)))
  const line = new Line(WAY.ruins)
  for (let left = 22; left > 9; left -= 1) {
    const [x, z] = line.at(line.length - left)
    const [ax, az] = guide.ahead('ruins', { x, z }, 9)
    assert.ok(away([ax, az], [x, z]) > 5, `at ${x.toFixed(1)}, ${z.toFixed(1)} it is ${away([ax, az], [x, z]).toFixed(1)} m away`)
  }
})

test('the bird stays before the player, waits for one who stands, and comes back to one who looks away', () => {
  const guide = new Guide(WAY, () => 0)
  const [stage] = STAGES.slice(1)
  const line = new Line(WAY[stage.id])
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

/** Each place is at the end of its part of the way. */
const FEET = Object.fromEntries(Object.entries(WAY).map(([id, points]) => [id, { x: points.at(-1)[0], y: 0, z: points.at(-1)[1] }]))
const asleepWithout = (...ids) => STAGES.filter(({ id }) => !ids.includes(id))
const stageOf = (id) => STAGES[IDS.indexOf(id)]
const at = ([x, z]) => ({ x, z })

test('the way leads to the next sleeping place, over a place that is awake, and back when nothing sleeps ahead', () => {
  const lead = (woken, asleep) => {
    const route = new Route(WAY, FEET)
    route.update(at(WAY[woken].at(-1)), asleep, stageOf(woken))
    return [route.target?.id ?? null, route.leg?.parts.map((k) => IDS[k]), route.leg?.way, route.isNext]
  }
  assert.deepEqual(lead('bridge', asleepWithout('bridge')), ['house', ['house', 'house'], 1, true])
  assert.deepEqual(lead('bridge', asleepWithout('bridge', 'house', 'square')), ['ruutli', ['house', 'ruutli'], 1, false])
  assert.deepEqual(lead('ruins', asleepWithout('ruins')), ['devil', ['ruins', 'ruins'], -1, false])
  assert.deepEqual(lead('angel', [stageOf('bridge')]), ['bridge', ['house', 'angel'], -1, false])
  assert.deepEqual(lead('house', []), [null, undefined, undefined, false])
})

test('the target does not change back and forth when a player passes a sleeping place, turns round and comes back', () => {
  const { line, parts } = new Route(WAY, FEET)
  const walk = (route, from, to, seen) => {
    for (let s = from; Math.abs(s - to) > 0.5; s += Math.sign(to - from) * 0.4) {
      // The player does not walk on the line itself.
      const [x, z] = line.at(s)
      route.update({ x: x + 3 * Math.sin(s), z: z + 3 * Math.cos(s * 1.3) }, STAGES, null)
      if (seen.at(-1) !== route.target.id) seen.push(route.target.id)
    }
    return seen
  }
  const route = new Route(WAY, FEET)
  const seen = walk(route, 0, parts.ruins.to, [])
  assert.deepEqual(seen, IDS)
  // One who walks up and down at the edge of a place that they have passed.
  const other = new Route(WAY, FEET)
  walk(other, 0, parts.house.to + 40, [])
  const turns = [other.target.id]
  for (let k = 0; k < 5; k++) for (const [a, b] of [[40, 16], [16, 40]]) walk(other, parts.house.to + a, parts.house.to + b, turns)
  assert.deepEqual(turns, ['square'])
})

test('at a place the bird waits small and beside the things, wherever the player stands', () => {
  const things = { house: [[111, -51.5], [110, -56.1]] }
  for (const [dx, dz] of [[0, 0], [2, 3], [-3, 2], [4, 1], [1, 5]]) {
    const guide = new Guide(WAY, () => 0, () => false, things)
    const [x, z] = [113.5 + dx, -47.5 + dz]
    const player = { x, z, y: 1.7, yaw: Math.atan2(x - 110, z + 56.1) }
    for (let t = 0; t < 12; t += 1 / 30) guide.update(1 / 30, { id: 'house' }, player)
    assert.ok(guide.rest > 0.95)
    assert.ok(Math.hypot(guide.at.x - x, guide.at.z - z) > 4.5, 'the bird is close to the eyes')
    for (const [tx, tz] of things.house) {
      const turn = Math.atan2(guide.at.x - x, guide.at.z - z) - Math.atan2(tx - x, tz - z)
      assert.ok(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > 0.4, `the bird is before the thing for a player at ${dx}, ${dz}`)
    }
  }
})

test('the bird stays beside a thing that has just woken and beside the thing to use, also when it comes back into the view', () => {
  const things = { angel: [[0, -20]], devil: [[30, -60]] }
  const ways = { angel: [[0, 40], [0, -16]], devil: [[0, -16], [0, -60], [28, -60]] }
  const beside = (guide, { x, z }, [tx, tz]) => {
    const turn = Math.atan2(guide.at.x - x, guide.at.z - z) - Math.atan2(tx - x, tz - z)
    return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)))
  }
  for (const far of [6, 10, 18, 25]) {
    const guide = new Guide(ways, () => 0, () => false, things)
    const player = { x: 0, z: -20 + far, y: 1.7, yaw: 0 }
    for (let t = 0; t < 14; t += 1 / 30) {
      guide.update(1 / 30, { id: 'devil' }, player, things.angel)
      if (t > 3) assert.ok(beside(guide, player, things.angel[0]) > 0.2, `the bird is before the angel after ${t.toFixed(1)} s for a player ${far} m away`)
    }
  }
})

test('the bird is small and weak close to the eyes', () => {
  const guide = new Guide(WAY, () => 0)
  const [bird, player] = [new Bird(), { x: 0, y: 1.7, z: 0 }]
  const lookAt = (away) => {
    Object.assign(guide, { isThere: true, rest: 0 })
    guide.at.set(0, 1.7, away)
    for (let t = 0; t < 2; t += 0.1) bird.update(0.1, guide, t, true, player)
    return [bird.uniforms.size.value, bird.uniforms.strength.value]
  }
  assert.deepEqual(lookAt(12), [1, 1])
  // The bird is 1.5 m wide. It does not become wider in the view than it is at 8 m.
  for (const away of [1, 2, 4]) {
    const [size, strength] = lookAt(away)
    assert.ok(size / away <= 1 / 8 + 1e-6 && strength <= 0.5, `${size} and ${strength} at ${away} m`)
  }
})

test('a player far from the way keeps the target, and the bird shows the direction to the way', () => {
  const route = new Route(WAY, FEET)
  const jaani = { x: -162, y: 5, z: -270, yaw: 0 }
  route.update(at(WAY.square.at(-1)), asleepWithout('square'), stageOf('square'))
  const { target } = route
  route.update(jaani, asleepWithout('square'), stageOf('square'))
  assert.equal(route.target, target)
  assert.equal(route.isNext, false)
  const guide = new Guide(WAY, () => 0)
  const [x, z] = guide.ahead(target.id, jaani, 9)
  assert.ok(Math.abs(away([x, z], [jaani.x, jaani.z]) - 9) < 0.01)
  assert.ok(guide.line.nearest(x, z).away < guide.line.nearest(jaani.x, jaani.z).away - 8)
  run(20, (dt) => guide.update(dt, target, jaani))
  assert.ok(away([guide.at.x, guide.at.z], [jaani.x, jaani.z]) < 13)
})

test('the bird leads over the whole way in both directions, also where the way goes back on itself, and at the height of the street', () => {
  const { terrain } = globe()
  const guide = new Guide(WAY, terrain.walk)
  for (const [from, to] of [['bridge', 'ruins'], ['ruins', 'bridge']]) {
    let [x, z] = WAY[from].at(-1)
    const goal = FEET[to]
    let steps = 0
    // The player always goes to the point that the bird shows.
    for (; away([x, z], [goal.x, goal.z]) > 1 && steps < 5000; steps++) {
      const [ax, az] = guide.ahead(to, { x, z }, 9)
      const d = away([ax, az], [x, z])
      ;[x, z] = [x + ((ax - x) / d) * Math.min(d, 0.5), z + ((az - z) / d) * Math.min(d, 0.5)]
    }
    assert.ok(steps < 2600, `from ${from} the player is at ${x.toFixed()}, ${z.toFixed()} after ${steps} steps`)
  }
  for (let s = 1; s < guide.line.length; s++) assert.ok(Math.abs(guide.floorAt(s) - guide.floorAt(s - 1)) < 1.3, `the floor jumps after ${s} m`)
  // Below Angel's Bridge the bird is on the street and not on the deck.
  const below = guide.line.nearest(-283.6, 55.6).along
  assert.ok(terrain.walk(-283.6, 55.6, 50) - guide.floorAt(below) > 2.5)
})

test('the lanterns light up to the target from the side of the player, and those of an earlier way stay on', () => {
  const posts = Object.fromEntries(IDS.map((id, k) => [id, [[k * 60, 0, 0], [k * 60 + 20, 0, 0]]]))
  const trail = new TrailLights(posts, PLACES)
  const { burns, span, front } = trail.uniforms
  const [HOUSE, RUUTLI] = [1, 3]
  trail.reset(['bridge'])
  trail.update(0.1, { parts: [RUUTLI, RUUTLI], way: -1 }, false, 0, false)
  assert.ok(front.value > trail.parts[RUUTLI][1] - 5, 'on the way back the far end lights first')
  run(20, (dt) => trail.update(dt, null, false, 0, false))
  assert.equal(front.value, span.value.x)
  trail.update(0.1, { parts: [HOUSE, HOUSE], way: 1 }, false, 0, false)
  assert.deepEqual(burns.value, [1, 0, 0, 1, 0, 0, 0, 0, 0])
  run(3, (dt) => trail.update(dt, null, true, 0, false))
  assert.ok(burns.value.every((share) => share === 1))
})
