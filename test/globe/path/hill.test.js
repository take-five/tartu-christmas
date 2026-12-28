import test from 'node:test'
import * as THREE from 'three'
import assert from 'node:assert/strict'
import { distanceToSegment, inside } from '../../../src/geo/polygon.js'
import { BOX, FINISH, FIRES, LOG, RACE, TEA, TREES } from '../../../src/globe/festive/hill.js'
import { SNOW_LANTERNS, STREET_LANTERNS } from '../../../src/globe/festive/snowLanterns.js'
import { pathsUnderGlass } from '../../../src/globe/city.js'
import { createMotion } from '../../../src/people/playback.js'
import { onRing, waitingAt } from '../../../src/globe/path/Gathering.js'
import { Line } from '../../../src/globe/path/Line.js'
import { HELPERS } from '../../../src/globe/path/scenes/helpers.js'
import { Joints } from '../../../src/globe/places/bones.js'
import { MONK_REST, SQUIRREL_REST } from '../../../src/globe/path/scenes/bones.js'
import { BEHIND, BESIDE, PILLARS, SHY, Shy, WIDE, poseMonk } from '../../../src/globe/path/scenes/monk.js'
import { CHEERS, LANES, WATCHERS, race } from '../../../src/globe/path/scenes/race.js'
import { AROUND, HALF, HEAPS, TAIL, Thief, poseSquirrel, wayBack, wayOut } from '../../../src/globe/path/scenes/squirrel.js'
import { LANTERNS, WAY } from '../../../src/globe/path/way.js'
import { walkerIn } from '../../support/walk.js'
import { globe } from '../globe.js'

const away = ([a, b], [x, z]) => Math.hypot(a - x, b - z)
const toLine = ([x, z], points) => Math.min(...points.slice(1).map((b, i) => distanceToSegment(x, z, points[i], b)))
const city = globe()
const around = walkerIn(city, { near: true })(-151, 10).world.collidersAround
const toRing = ([x, z], ring) => (inside(ring, x, z) ? -1 : 1) * toLine([x, z], [...ring, ring[0]])
/** Metres from a place to what stands in the town: houses, trees, posts, walls, fences and benches. `own` are the things at that place itself. */
function clear(at, own = 0.01) {
  const things = around(...at).filter(({ x, z }) => x === undefined || away([x, z], at) > own).map(({ ring, from, to, x, z, r }) => (ring ? toRing(at, ring) : from ? distanceToSegment(...at, from, to) - r : away([x, z], at) - r))
  const houses = city.buildingLookup.at(...at, 3).filter(({ landmark }) => !landmark).map(({ ring }) => toRing(at, ring))
  const benches = city.benches.map(({ x, z }) => away([x, z], at) - 0.8)
  return Math.min(...things, ...houses, ...benches)
}
const isFree = (at, room, what, own) => assert.ok(clear(at, own) > room, `${what} at ${at.map((c) => c.toFixed(1))} has ${clear(at, own).toFixed(2)} m`)
const each = (points, step = 0.25) => { const line = new Line(points); return Array.from({ length: Math.floor(line.length / step) + 1 }, (_, i) => line.at(i * step)) }

test('the lights on the hill stand free, and the way stays open', () => {
  const ways = Object.values(WAY)
  const lamps = [...Object.values(LANTERNS).flat(), ...SNOW_LANTERNS]
  for (const [list, room] of [[TREES.map(({ at }) => at), BOX * 1.45], [FIRES, LOG + 0.1]]) for (const at of list) {
    isFree(at, room, 'a light')
    assert.ok(Math.min(...ways.map((line) => toLine(at, line))) > room + 1.5, `a light at ${at} is on the way`)
    assert.ok(Math.min(...lamps.map((one) => away(one, at))) > room + 0.5, `a light at ${at} is in a lantern`)
  }
})

test('the snow lanterns that lead into the side streets leave the middle of the street open', () => {
  const streets = city.roads.filter(({ line, area }) => line && !area).map(({ line }) => line)
  for (const at of STREET_LANTERNS) {
    isFree(at, 0.5, 'a snow lantern', 0.1)
    assert.ok(Math.min(...streets.map((line) => toLine(at, line))) > 2.8, `a snow lantern at ${at} is on the street`)
  }
})

test('people on the paths of the town do not walk through the lights or the race', () => {
  const { holds } = pathsUnderGlass()
  const paths = city.roads.filter(({ line, area }) => line && !area).filter((road) => holds(road)).map(({ line }) => line)
  for (const at of [...TREES.map((one) => one.at), ...FIRES, ...HEAPS, TEA]) assert.ok(Math.min(...paths.map((line) => toLine(at, line))) > 0.75, `a path is ${Math.min(...paths.map((line) => toLine(at, line))).toFixed(2)} m from ${at}`)
  for (const lane of LANES) for (const at of each(lane, 1)) assert.ok(Math.min(...paths.map((line) => toLine(at, line))) > 1, `a path crosses the race at ${at.map((c) => c.toFixed(1))}`)
  assert.ok(RACE.length)
})

test('the race goes down the real slope, and no sledge meets a tree, a log, the gate or another sledge', () => {
  const { ground } = city.terrain
  LANES.forEach((lane, k) => {
    assert.ok(ground(...lane[0]) - ground(...lane.at(-1)) > 10)
    // The sledge of the bear is wider.
    for (const at of each(lane)) isFree(at, k === 3 ? 0.65 : 0.45, `sledge ${k}`)
    for (const other of LANES.slice(k + 1)) for (const at of each(lane, 1)) assert.ok(toLine(at, other) > (other === LANES[3] ? 0.75 : 0.6), `sledge ${k} is ${toLine(at, other).toFixed(2)} m from another`)
  })
  const stand = [...CHEERS, ...WATCHERS]
  stand.forEach((at, i) => {
    isFree(at, 0.35, 'a figure')
    for (const lane of LANES) assert.ok(toLine(at, lane) > 0.6, `the figure at ${at} is ${toLine(at, lane).toFixed(2)} m from a sledge`)
    for (const other of stand.slice(i + 1)) assert.ok(away(at, other) > 0.8)
  })
  const [[a], [b]] = FINISH.posts
  for (const lane of LANES) assert.ok(lane.at(-1)[0] > a + 1 && lane.at(-1)[0] < b - 1)
})

test('in two whole races nobody jumps, and no figure or sledge goes through another', (t) => {
  globalThis.matchMedia = () => ({ matches: false })
  t.after(() => delete globalThis.matchMedia)
  const { ground } = city.terrain
  const clips = new Proxy({}, { get: () => ({ duration: 1, length: 1, frames: 2, fps: 1 }) })
  const figures = race.cast.map(({ at: [x, z], ...own }) => ({ ...own, x, z, heading: 0, scale: 1, acts: {}, motion: createMotion('idle'), character: { clips } }))
  const state = { stage: null, clock: 0 }
  const [sledge, cord] = [new THREE.Object3D(), new THREE.Object3D()]
  const sleds = { update() {} }
  const now = { figures, isAwake: true, dt: 1 / 30, player: { x: -151, z: 10 }, walk: ground, wake: { tell() {} }, ground, sleds, sledge, cord, lamps: LANES.map(() => ({ put() {} })), state }
  const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
  const parties = new Set()
  for (let frame = 0; frame < 30 * 200; frame++) {
    const before = figures.map(({ x, z }) => ({ x, z }))
    race.play(now)
    if (state.stage === 'party') parties.add(Math.round((frame - state.clock * 30) / 30))
    figures.forEach((figure, i) => {
      const where = `${state.stage} after ${(frame / 30).toFixed(1)} s, figure ${i}`
      if (frame && state.stage !== 'ready') assert.ok(gap(figure, before[i]) < 0.35, `${where} jumps ${gap(figure, before[i]).toFixed(2)} m`)
      figures.forEach((other, j) => {
        if (j === i) return
        assert.ok(gap(figure, other) > 0.62, `${where} is ${gap(figure, other).toFixed(2)} m from ${j}`)
        if (other.sled) assert.ok(gap(figure, other.sled) > 0.62, `${where} is ${gap(figure, other.sled).toFixed(2)} m from sledge ${j}`)
        if (figure.sled && other.sled) assert.ok(gap(figure.sled, other.sled) > 0.62, `${where} has its sledge in sledge ${j}`)
      })
    })
  }
  assert.ok(parties.size >= 2, 'the race goes on')
})

test('the helpers stand beside their tree and not on the way', () => {
  for (const at of HELPERS) {
    isFree(at, 0.35, 'a helper')
    assert.ok(toLine(at, WAY.angel) > 1)
  }
})

test('the squirrel runs around the tree and the heaps, and through nothing', () => {
  const [{ at: tree }] = TREES.filter(({ height }) => height === 3.3)
  const ways = HEAPS.flatMap((_, k) => [wayOut(k), wayBack(k, (k + 1) % HEAPS.length)])
  for (const at of ways.flatMap((points) => each(points))) {
    isFree(at, HALF, 'the squirrel')
    assert.ok(away(at, tree) > AROUND - 0.06, `it runs through the tree at ${at}`)
  }
  for (const at of HEAPS) { isFree(at, 0.5, 'a heap'); assert.ok(toLine(at, WAY.ruins) > 1.8) }
})

test('the squirrel hides every glass ball, the tree gets new ones, and a player only stops it for a moment', () => {
  const thief = new Thief()
  const [{ at: tree }] = TREES.filter(({ height }) => height === 3.3)
  let most = 0
  const seen = new Set()
  for (let t = 0; t < 70; t += 0.05) {
    thief.update(0.05)
    seen.add(thief.stage)
    const tail = [thief.at[0] - Math.sin(thief.heading) * TAIL, thief.at[1] - Math.cos(thief.heading) * TAIL]
    assert.ok(away(tail, tree) > 1.05, `its tail is in the tree while it ${thief.stage}, ${away(tail, tree).toFixed(2)} m from the trunk`)
    isFree(tail, 0.05, 'its tail')
    most = Math.max(most, thief.balls.filter((k) => k === 2).length)
  }
  assert.equal(most, HEAPS.length)
  assert.deepEqual([...seen].sort(), ['guards', 'hides', 'looks', 'returns', 'runs', 'takes'])
  thief.reset()
  while (thief.stage !== 'runs' || away(thief.at, tree) < 2.2) thief.update(0.05)
  const { at } = thief
  thief.update(0.05, 3, 0)
  assert.deepEqual([thief.isStaring, thief.at], [true, at])
  for (let t = 0; t < 4; t += 0.05) thief.update(0.05, 3, 0)
  assert.notDeepEqual(thief.at, at)
})

test('the ghost keeps clear of the pillars, the tea, the dancers and those who wait', () => {
  for (const [x, z] of PILLARS) for (const side of [-1, 1]) for (const [dx, dz] of [BEHIND, BESIDE]) {
    const at = [x + side * dx, z + dz]
    isFree(at, WIDE + 0.05, 'the ghost')
    for (let a = 0; a < 6.3; a += 0.1) assert.ok(away(at, onRing(a)) > WIDE + 0.6)
    for (let k = 0; k < 12; k++) assert.ok(away(at, waitingAt(k)) > WIDE + 0.6)
  }
  isFree(TEA, 0.6, 'the tea', 0.01)
})

test('the ghost hides from a player who comes near, and comes back at another pillar', () => {
  const shy = new Shy()
  const player = { x: -443.8, z: -12 }
  const run = (seconds) => { for (let t = 0; t < seconds; t += 0.05) shy.update(0.05, player) }
  run(4)
  assert.equal(shy.out, 1)
  const { k } = shy
  Object.assign(player, { x: PILLARS[k][0], z: PILLARS[k][1] + 3 })
  run(1)
  assert.equal(shy.out, 0)
  run(4)
  assert.equal(shy.out, 1)
  assert.notEqual(shy.k, k)
  assert.ok(shy.distance(shy.k, player) > SHY)
})

/** The bones of a puppet as its pose sets them. */
function posed(rest, pose, state) {
  const bones = {}
  pose(new Joints({ set: (name, matrix) => { bones[name] = matrix } }, rest), state)
  assert.deepEqual(new Set(Object.keys(bones)), new Set(Object.keys(rest)))
  for (const [name, { elements }] of Object.entries(bones)) assert.ok(elements.every(Number.isFinite), name)
  return Object.fromEntries(Object.entries(bones).map(([name, matrix]) => [name, new THREE.Vector3().setFromMatrixPosition(matrix)]))
}

test('the paws of the squirrel are at both sides of a ball that it holds, and together without one', () => {
  const wide = (state) => { const { LHand, RHand } = posed(SQUIRREL_REST, poseSquirrel, state); return LHand.x - RHand.x }
  assert.ok(wide({ holds: 1 }) > 0.22 && wide({ holds: 1 }) < 0.32)
  assert.ok(wide({}) < 0.2)
})

test('the ghost lifts the cup to its mouth with both hands', () => {
  const [low, high] = [0, 1].map((sips) => posed(MONK_REST, poseMonk, { sips }))
  assert.ok(high.Cup.y > low.Cup.y + 0.2)
  for (const side of ['LHand', 'RHand']) for (const bones of [low, high]) assert.ok(Math.abs(bones[side].distanceTo(bones.Cup) - MONK_REST[side].distanceTo(MONK_REST.Cup)) < 0.02, side)
})
