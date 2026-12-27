import test from 'node:test'
import assert from 'node:assert/strict'
import { GuideLight } from '../../../src/globe/path/GuideLight.js'
import { Lead } from '../../../src/globe/path/Lead.js'
import { onEight } from '../../../src/globe/path/Otters.js'
import { TRAILS, WAYS } from '../../../src/globe/path/trails.js'
import { GREAT_BELL, LANTERN } from '../../../src/globe/wake/districts.js'
import { AWAKE_LINE, STAGES } from '../../../src/globe/wake/stages.js'
import { STAND } from '../../../src/carriage/route.js'
import { ROPE } from '../../../src/globe/square/plan.js'
import { place } from '../../../src/square/layout.js'
import { addMarket } from '../../../src/square/market/market.js'
import { addFountain, addLanterns } from '../../../src/square/props.js'
import { createContext } from '../../../src/tiles/buildTile.js'
import { go, walkerIn } from '../../support/walk.js'
import { globe } from '../globe.js'

const PLACES = { square: { x: 0, y: 0, z: 0 }, river: { x: 100, y: 0, z: 0 }, rest: { x: 200, y: 0, z: 0 } }
const FAR = { x: 50, z: 80 }
const away = ([a, b], [x, z]) => Math.hypot(a - x, b - z)
const run = (seconds, step) => { for (let t = 0; t < seconds; t += 0.1) step(0.1) }

test('one beam stands in the town, at the place whose turn it is', () => {
  const guideLight = new GuideLight(PLACES)
  const footOf = () => guideLight.mesh.material.uniforms.foot.value.x
  const [square, river] = STAGES
  run(4, (dt) => guideLight.update(dt, square, null, 0, FAR, false))
  assert.deepEqual([guideLight.mesh.visible, footOf()], [true, 0])
  run(4, (dt) => guideLight.update(dt, null, 1, 0, FAR, false))
  assert.equal(guideLight.mesh.visible, false, 'no beam stands while a wave runs')
  run(0.5, (dt) => guideLight.update(dt, river, null, 0, FAR, false))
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

test('each way leads from the place of one stage to that of the next', () => {
  const rope = place(ROPE.u, ROPE.v)
  assert.ok(away(TRAILS.river[0], rope) < 16)
  assert.ok(away(TRAILS.river.at(-1), LANTERN) < 16)
  assert.ok(away(TRAILS.rest[0], LANTERN) < 16)
  assert.ok(away(TRAILS.rest.at(-1), GREAT_BELL) < 22)
  for (const lamps of Object.values(TRAILS)) for (const [i, lamp] of lamps.slice(1).entries()) assert.ok(away(lamp, lamps[i]) < 30, `the gap after ${lamps[i]} is ${away(lamp, lamps[i]).toFixed(1)} m`)
})

test('a player can walk along the lanterns to each place', () => {
  const city = globe()
  const square = { ...createContext(), stands: [] }
  for (const add of [addFountain, addMarket, addLanterns]) add(square, city.terrain.ground)
  city.magic.square(square, { children: [] })
  const w = walkerIn(city, { near: true })(...place(ROPE.u + 2, ROPE.v))
  const { collidersAround } = w.world
  w.world.collidersAround = (x, z) => [...collidersAround(x, z), ...square.colliders]
  for (const [name, points] of Object.entries(WAYS)) for (const [x, z] of points) assert.ok(go(w, x, z, 30), `the way to ${name} stops at ${w.x.toFixed(1)}, ${w.z.toFixed(1)} before ${x}, ${z}`)
  assert.ok(away([w.x, w.z], GREAT_BELL) < 12)
})

test('the way to the ruins leaves room for the carriage at its stand', () => {
  const [x0, z0] = STAND
  for (const [i, [bx, bz]] of WAYS.rest.slice(1).entries()) for (let t = 0; t <= 1; t += 0.02) {
    const [ax, az] = WAYS.rest[i]
    const [x, z] = [ax + (bx - ax) * t, az + (bz - az) * t]
    assert.ok(Math.hypot(x - x0, z - z0) > 2, `${x.toFixed(1)}, ${z.toFixed(1)}`)
  }
})

test('the otters skate on the river, in the district that the lantern wakes', () => {
  const { terrain } = globe()
  for (let a = 0; a < Math.PI * 2; a += 0.05) {
    const [x, z] = onEight(a)
    assert.ok(terrain.bed(x, z) < terrain.level && Math.abs(terrain.walk(x, z, terrain.level) - terrain.level) < 0.3, `there is no ice at ${x.toFixed(1)}, ${z.toFixed(1)}`)
  }
})
