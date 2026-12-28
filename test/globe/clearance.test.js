import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { pathsUnderGlass } from '../../src/globe/city.js'
import { HALF, THINGS } from '../../src/globe/pathRoom.js'
import { FELT_SCENES } from '../../src/globe/felt/scenes.js'
import { wayAt } from '../../src/globe/felt/heroes/Pair.js'
import { Gathering } from '../../src/globe/path/Gathering.js'
import { Otters, onEight } from '../../src/globe/path/Otters.js'
import { WayScene } from '../../src/globe/path/scenes/WayScene.js'
import { band } from '../../src/globe/path/scenes/band.js'
import { busQueue } from '../../src/globe/path/scenes/busQueue.js'
import { candles } from '../../src/globe/path/scenes/candles.js'
import { cocoa } from '../../src/globe/path/scenes/cocoa.js'
import { fiddler } from '../../src/globe/path/scenes/fiddler.js'
import { fishThief } from '../../src/globe/path/scenes/fishThief.js'
import { slide } from '../../src/globe/path/scenes/slide.js'
import { snowball } from '../../src/globe/path/scenes/snowball.js'
import { gingerMan } from '../../src/globe/path/scenes/gingerMan.js'
import { helpers } from '../../src/globe/path/scenes/helpers.js'
import { longTree } from '../../src/globe/path/scenes/longTree.js'
import { mice } from '../../src/globe/path/scenes/mice.js'
import { neighbours } from '../../src/globe/path/scenes/neighbours.js'
import { parcels } from '../../src/globe/path/scenes/parcels.js'
import { porch } from '../../src/globe/path/scenes/porch.js'
import { race } from '../../src/globe/path/scenes/race.js'
import { shovels } from '../../src/globe/path/scenes/shovels.js'
import { sneak } from '../../src/globe/path/scenes/sneak.js'
import { students } from '../../src/globe/path/scenes/students.js'
import { uphill } from '../../src/globe/path/scenes/uphill.js'
import { SNOWMAN } from '../../src/globe/square/plan.js'
import { VISITORS } from '../../src/globe/square/visitors.js'
import { GREAT_BELL } from '../../src/globe/wake/districts.js'
import { Cast } from '../../src/people/cast.js'
import { connect, pointOn, roomAt } from '../../src/people/network.js'
import { rng } from '../../src/random.js'
import { StandingGroup, stay } from '../../src/scenes/StandingGroup.js'
import { createMembers } from '../../src/scenes/members.js'
import { FOUNTAIN, RINK, heading, place } from '../../src/square/layout.js'
import { addMarket } from '../../src/square/market/market.js'
import { addFountain, addLanterns } from '../../src/square/props.js'
import { addRink } from '../../src/square/rink.js'
import { trimTree } from '../../src/square/tree.js'
import { createContext } from '../../src/tiles/buildTile.js'
import { centrePaths } from '../town/paths.js'
import { walkerIn } from '../support/walk.js'
import { gapTo } from './clearance.js'
import { felt } from './felt/folk.js'
import { SECTORS, footprint } from './felt/footprint.js'
import { globe } from './globe.js'

/**
 * Nobody of felt stands or walks inside a thing. These contacts are wanted, and the tests leave them out:
 * - the sellers inside the glass houses, and the skaters, who keep to the ice by themselves
 * - the owl on its desk before the university, because it stands on the desk
 * - figures of one scene that touch: the couple is arm in arm, the choir stands shoulder to shoulder, children stand close to Santa
 * A stroller in the narrowest lanes of the city can touch a wall with a hand, because these lanes have no more room.
 */
const TOUCH = 0.03

const { characters } = await felt()
const city = globe()
const { ground, walk } = city.terrain
const known = new Map(characters.map((one) => [one.id, one]))
const square = { ...createContext(), stands: [] }
addRink(square, new THREE.Group(), null, ground)
for (const add of [addFountain, addMarket, addLanterns, trimTree]) add(square, ground)
city.magic.square(square, { children: [] })
const tiles = walkerIn(city, { near: true })(0, 0).world.collidersAround
const around = (x, z, y) => [...tiles(x, z), ...square.colliders].filter(({ y0 = -Infinity, y1 = Infinity }) => y >= y0 && y < y1)

/** Metres between the outline of a figure and the nearest thing, below 0 in it, and Infinity with nothing near. */
function room({ character, x, y, z, heading: turn, scale }, clip) {
  const things = around(x, z, y).filter((thing) => gapTo(thing, x, z) < 1.5)
  const reach = footprint(character, clip)
  return Math.min(...reach.map((r, k) => {
    const a = turn + (k / SECTORS) * Math.PI * 2
    return Math.min(...things.map((thing) => gapTo(thing, x + Math.sin(a) * r * scale, z + Math.cos(a) * r * scale)))
  }))
}
/** Metres between two figures, each measured in the direction of the other one. */
function between(p, q) {
  const reach = (a, b) => footprint(a.character, a.motion.clip)[Math.round(((Math.atan2(b.x - a.x, b.z - a.z) - a.heading) / (Math.PI * 2)) * SECTORS + SECTORS * 9) % SECTORS] * a.scale
  return Math.hypot(p.x - q.x, p.z - q.z) - reach(p, q) - reach(q, p)
}

test('no figure could stand in a table, a booth or a barrel at any place of a visitor of the square', () => {
  const figures = [...new Map(characters.map((one) => [one.figure, one])).values()]
  for (const { u, v, facing } of VISITORS.standers) for (const character of figures) {
    const [x, z] = place(u, v)
    const free = room({ character, x, z, y: walk(x, z, 50), heading: heading(facing[0] - u, facing[1] - v), scale: character.size ?? 1 }, character.clips.talk_a ? 'talk_a' : 'idle_a')
    assert.ok(free > -TOUCH, `${character.figure} at ${u}, ${v}: ${free.toFixed(2)} m`)
  }
})

test('the ways of the street scenes over the market have room for a group of wide figures', () => {
  const lines = FELT_SCENES.flatMap(({ id, ways = [] }) => ways.flat().filter(({ line }) => line).map((leg) => ({ id, ...leg })))
  assert.ok(lines.length > 6)
  for (const { id, line, room: beside } of lines) {
    const [edge] = connect([{ kind: 'pedestrian', line, left: '0', right: '0' }]).edges
    for (let s = 0; s <= edge.length; s += 0.4) {
      const { x, z } = pointOn(edge, s)
      const free = Math.min(...around(x, z, walk(x, z, 50)).map((thing) => gapTo(thing, x, z)))
      assert.ok(free > beside + HALF - 0.1, `${id} at ${x.toFixed(1)}, ${z.toFixed(1)}: ${free.toFixed(2)} m`)
    }
  }
})

test('no path of the city leads through a lantern or another thing of the globe', () => {
  const { fit } = pathsUnderGlass()
  const { edges } = connect(centrePaths(city.terrain).flatMap(fit))
  assert.ok(edges.length > 1000)
  for (const edge of edges) {
    const [x0, x1, z0, z1] = edge.box
    const near = THINGS.filter(({ at: [x, z] }) => x > x0 - 5 && x < x1 + 5 && z > z0 - 5 && z < z1 + 5)
    if (near.length) for (let s = 0; s <= edge.length; s += 0.4) {
      const { x, z, dx, dz } = pointOn(edge, s)
      const [left, right] = roomAt(edge, s, 1)
      for (const side of [-left, 0, right]) for (const { at, r } of near) {
        const free = Math.hypot(x - dz * side - at[0], z + dx * side - at[1]) - r
        assert.ok(free > -0.2, `${at} is ${(-free).toFixed(2)} m in the way at ${x.toFixed(1)}, ${z.toFixed(1)}`)
      }
    }
  }
})

test('nobody of a standing scene is in a thing', () => {
  for (const group of FELT_SCENES.filter(({ spots, Actors }) => spots && !Actors)) for (const spot of group.spots) {
    const { story, ...rest } = group
    const { members } = new StandingGroup({ ...rest, members: createMembers(group, known, rng(3)) }, stay(spot, rng(4)), { walk, random: rng(5) })
    for (const p of members) assert.ok(room(p, p.motion.clip) > -TOUCH, `${group.name}, ${p.character.figure} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}: ${room(p, p.motion.clip).toFixed(2)} m`)
  }
})

/** A scene of the way that sleeps first and wakes then. `look` sees its people several times in a second. */
function play(make, [x, z], seconds, look, seed, start = -1) {
  let isAwake = false
  const cast = new Cast(characters, rng(seed))
  const scene = make({ city, scene: new THREE.Scene(), field: { matte: (material) => material }, materials: { paint: new THREE.MeshBasicMaterial(), fabric: new THREE.MeshBasicMaterial(), snow: new THREE.MeshBasicMaterial() }, renderer: { initTexture() {}, setRenderTarget() {}, async compileAsync() {} }, people: () => ({ cast }) }, { isAwake: () => isAwake, tell() {} })
  for (let t = start; t < seconds; t += 0.1) {
    isAwake = t >= 0
    scene.update(0.1, { x, z, y: walk(x, z, 50) })
    if (t < 0 || Math.round(t * 10) % 4 === 0) look(scene.people, t)
  }
}

test('the figures of the great bell walk to their ring and dance without touching the ruins, the frame or each other', () => {
  for (const seed of [1, 2]) play((...world) => new Gathering(...world), GREAT_BELL, 28, (people, t) => {
    assert.equal(people.length, 12)
    for (const [i, p] of people.entries()) {
      assert.ok(room(p, p.motion.clip) > -TOUCH, `${p.character.figure} after ${t.toFixed(1)} s at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`)
      for (const q of people.slice(i + 1)) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 2.2 || between(p, q) > -TOUCH, `${p.character.figure} and ${q.character.figure} after ${t.toFixed(1)} s: ${between(p, q).toFixed(2)} m`)
    }
  }, seed)
})

test('the pupils before the university run and stand clear of the walls and the desk of the owl', () => {
  play((world, wake) => new WayScene(world, wake, students), students.at, 12, ([owl, ...others], t) => {
    for (const p of others) assert.ok(room(p, p.motion.clip) > -TOUCH, `${p.character.figure} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`)
    apart(others, `${t.toFixed(1)} s after the wave`)
  }, 1)
})

/** Nobody of these figures is in a thing or in another one. */
function apart(people, where) {
  for (const [i, p] of people.entries()) for (const q of people.slice(i + 1)) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 2.2 || between(p, q) > -TOUCH, `${p.character.id} and ${q.character.id} ${where}: ${between(p, q).toFixed(2)} m, at ${[p.x, p.z, q.x, q.z].map((v) => v.toFixed(1))}`)
}

test('the racers, their sledges and the watchers of the race touch no tree, bench, log or gate, and not each other', () => {
  globalThis.matchMedia = () => ({ matches: false })
  play((world, wake) => new WayScene(world, wake, race), race.at, 100, (people, t) => {
    for (const p of people) assert.ok(room(p, p.motion.clip) > -TOUCH, `${p.character.id} after ${t.toFixed(1)} s at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}: ${room(p, p.motion.clip).toFixed(2)} m`)
    apart(people, `after ${t.toFixed(1)} s`)
  }, 1)
  delete globalThis.matchMedia
})

/** The children on the long sledge sit close together, so only the walls and the bear count there. */
test('the bear with the sledge and the children beside the way touch no wall', () => {
  globalThis.matchMedia = () => ({ matches: false })
  play((world, wake) => new WayScene(world, wake, uphill), uphill.at, 70, (people, t) => {
    for (const p of people) assert.ok(room(p, p.motion.clip) > -TOUCH, `${p.character.id} after ${t.toFixed(1)} s at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}: ${room(p, p.motion.clip).toFixed(2)} m`)
  }, 1)
  delete globalThis.matchMedia
})

const alone = (plan, seconds) => {
  globalThis.matchMedia = () => ({ matches: false })
  play((world, wake) => new WayScene(world, wake, { ...plan, dress: null }), plan.at, seconds, (people, t) => {
    for (const p of people) assert.ok(room(p, p.motion.clip) > -TOUCH, `${p.character.id} after ${t.toFixed(1)} s at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}: ${room(p, p.motion.clip).toFixed(2)} m`)
    apart(people, `after ${t.toFixed(1)} s`)
  }, 1)
  // The place can be awake already when the page opens.
  play((world, wake) => new WayScene(world, wake, { ...plan, dress: null }), plan.at, 1, () => {}, 1, 0)
  delete globalThis.matchMedia
}

test('the pupils behind the owl, the neighbours with shovels, the queue of the fox and the carriers of the tree have room', () => {
  alone(sneak, 70)
  alone(shovels, 40)
  alone(cocoa, 90)
  alone(longTree, 90)
})

test('the owl with the ball, the fiddler, the row with candles, the children on the bank and the thief of the fish have room', () => {
  alone(snowball, 50)
  alone(fiddler, 30)
  alone(candles, 20)
  alone(slide, 40)
  alone(fishThief, 60)
})

test('the neighbours, the hedgehog with its tower and the queue for the bus have room', () => {
  alone(neighbours, 50)
  alone(parcels, 80)
  alone(busQueue, 82)
})

test('the baker who runs and the listeners of the mice have room', () => {
  alone(gingerMan, 30)
  alone(mice, 25)
})

/** The helpers lie close to each other after they fell, and the bear is in the porch, so only the walls count here. */
test('the helpers at the rope of the bear touch no wall', () => {
  globalThis.matchMedia = () => ({ matches: false })
  play((world, wake) => new WayScene(world, wake, porch), porch.at, 25, ([, ...others], t) => {
    for (const p of others) assert.ok(room(p, p.motion.clip) > -TOUCH, `${p.character.id} after ${t.toFixed(1)} s at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}: ${room(p, p.motion.clip).toFixed(2)} m`)
  }, 1)
  delete globalThis.matchMedia
})

test('the helpers at the fir tree touch no wall and not each other', () => {
  play((world, wake) => new WayScene(world, wake, helpers), helpers.at, 10, (people) => {
    for (const p of people) assert.ok(room(p, p.motion.clip) > -TOUCH, `${p.character.id}: ${room(p, p.motion.clip).toFixed(2)} m`)
    apart(people, 'at the tree')
  }, 1)
})

test('nobody of the band touches another player', () => {
  play((world, wake) => new WayScene(world, wake, band), band.at, 14, (people) => {
    // The stage is a thing too, and they stand in the middle of it.
    for (const [i, p] of people.entries()) for (const q of people.slice(i + 1)) assert.ok(between(p, q) > 0, `${p.character.figure} and ${q.character.figure}: ${between(p, q).toFixed(2)} m`)
  }, 1)
})

test('the otters, the pair on the ice and the snowman have room around them', () => {
  play((...world) => new Otters(...world), onEight(0), 45, (people) => {
    for (const p of people) assert.ok(room(p, p.motion.clip) > 0.3)
  }, 1)
  for (let a = 0; a < Math.PI * 2; a += 0.05) {
    const edge = 1 / Math.hypot(Math.cos(a) / RINK.ru, Math.sin(a) / RINK.rv)
    assert.ok(Math.min(wayAt(a) - FOUNTAIN.radius, edge - wayAt(a)) > 1)
  }
  const [x, z] = place(SNOWMAN.u, SNOWMAN.v)
  assert.ok(Math.min(...around(x, z, ground(x, z) + 0.5).map((thing) => gapTo(thing, x, z)).filter((gap) => gap > -0.5)) > 1.2)
})
