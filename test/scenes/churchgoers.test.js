import test from 'node:test'
import assert from 'node:assert/strict'
import { AXIS, BACK, DOOR, LEAVES, atDoor, floorAtDoor, fromDoor, isInside } from '../../src/landmarks/stJohnsDoorway.js'
import { rng } from '../../src/random.js'
import { MOST, Scenes } from '../../src/scenes/Scenes.js'
import { Service } from '../../src/scenes/church/Service.js'
import { SCENES } from '../../src/scenes/groups/groups.js'
import { churchgoers } from '../../src/scenes/groups/churchgoers.js'
import { createMembers, dressMembers } from '../../src/scenes/members.js'
import { Outfit } from '../../src/scenes/wear/Outfit.js'
import { ringingAt, strikesBetween } from '../../src/sound/bellTimes.js'
import { known, readCharacters } from './characters.js'
import { loadCentre } from './world.js'

const centre = loadCentre()
for (const c of known.values()) for (const clip of Object.values(c.clips)) Object.assign(clip, { row: 0, frames: 30 })
const between = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const placeOf = ([x, z]) => ({ x, z })
const wardrobe = { start: () => ({ step: () => true, draw() {}, remove() {} }) }
/** In the open air before the door, on the side of the street. */
const WATCHES = { ...placeOf(atDoor(-9, 4)) }

/** A visit with a player who stands at one place. `see(x, z)` tells whether the player can see a place. */
function visit(seed, player, { sees = () => false, most = MOST } = {}) {
  const scenes = new Scenes({ groups: SCENES, paths: centre, characters: known, wardrobe, random: rng(seed), most })
  const service = new Service(scenes)
  let time = 0
  const step = 0.1
  return {
    scenes,
    get time() { return time },
    get scene() { return scenes.active.find(({ group }) => group.id === 'churchgoers') },
    run(seconds, check = () => {}) {
      for (const end = time + seconds; time < end; time += step) {
        scenes.update(step, player, { sees })
        service.update(time)
        check(time)
      }
    },
  }
}

test('nobody goes to the church before the bell rings, and nobody comes between two ringings', () => {
  const v = visit(1, WATCHES)
  const [first] = strikesBetween(0, 100)
  v.run(first - 0.2, () => assert.ok(!v.scene))
  v.run(2)
  assert.ok(v.scene)
  assert.deepEqual([0, 34, 36, 58, 62, 200, 276].map(ringingAt), [null, null, 0, 0, null, null, 1])
  // After everybody has gone in the scene is over until the next ringing.
  v.run(200)
  assert.ok(!v.scene)
  v.run(270 - v.time, () => assert.ok(!v.scene))
  v.run(10)
  assert.ok(v.scene)
})

test('a player who has no scene around them near the church gets another one, and no visitors without the bell', () => {
  const player = placeOf(atDoor(-60, 40))
  for (let seed = 0; seed < 12; seed++) {
    const scenes = new Scenes({ groups: SCENES, paths: centre, characters: known, wardrobe, random: rng(seed) })
    for (let i = 0; i < 600; i++) {
      scenes.update(0.5, player, { sees: () => false })
      assert.ok(!scenes.active.some(({ group }) => group.isCalled))
    }
  }
})

test('a player who is far from the church does not call anybody, and the scenes there go on', () => {
  const v = visit(2, { x: 60, z: 90 })
  v.run(280, () => assert.ok(!v.scene))
})

test('everybody walks to the open door without crossing a wall, goes in, and is hidden there', () => {
  for (const seed of [3, 4, 5]) {
    const v = visit(seed, WATCHES)
    const last = new Map()
    v.run(230, (time) => {
      const members = v.scene?.walkers?.members ?? []
      for (const p of members) {
        const { into, left } = fromDoor(p.x, p.z)
        const where = `${p.id ?? p.character.id} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}, ${time.toFixed(0)} s: ${into.toFixed(2)} in, ${left.toFixed(2)} to the left`
        // The street goes on beside the gable, which stands out from the tower by half a metre.
        if (into > (Math.abs(left) < 3 ? 0 : AXIS.gable) && into < 8 && Math.abs(left) < 9) {
          if (into < -LEAVES) assert.ok(Math.abs(left) < DOOR.width / 2 - 0.2, `${where}: in the wall of the doorway`)
          assert.ok(into < -BACK - 0.3, `${where}: in the back wall`)
        } else if (floorAtDoor(p.x, p.z) === null && !(into > -1.2 && into < 0 && Math.abs(left) < 2.8)) assert.ok(centre.free(p.x, p.z, p.floor + 0.3), `${where}: in an obstacle`)
        const before = last.get(p)
        if (before) assert.ok(between(p, before) < 0.3, `${where}: jumps`)
        last.set(p, { x: p.x, z: p.z })
      }
    })
    assert.equal(last.size, churchgoers.members.length, 'not everybody came')
    for (const [p, at] of last) assert.ok(isInside(p.x, p.z) && between(at, placeOf(atDoor(3))) < 4, `somebody stopped at ${at.x.toFixed(1)}, ${at.z.toFixed(1)}`)
  }
})

test('nobody outside can see the place where the visitors leave the scene', () => {
  // The player stands before the door, but not in it, because the walls of the church are closed for them.
  for (let left = -12; left <= 12; left += 0.5) for (const out of [-0.5, -1, -3, -10]) for (const side of [-1, 1]) for (const into of [2, 3, 3.9]) {
    const goal = side * 2.35
    // The way of the eye to the shoulder that is nearest to the doorway, at the end of the open leaf.
    const shoulder = goal - side * 0.3
    if (into <= -LEAVES) continue
    const at = left + ((shoulder - left) * (-LEAVES - out)) / (into - out)
    const start = left + ((shoulder - left) * (0 - out)) / (into - out)
    assert.ok(Math.abs(at) > DOOR.width / 2 - 0.08 || Math.abs(start) > DOOR.width / 2, `from ${left}, ${out} to ${goal}, ${into}`)
  }
})

test('the feet go up the steps to the floor of the church', () => {
  assert.equal(floorAtDoor(...atDoor(-3)), null)
  // The street beside the gable is not higher.
  for (const left of [-9, -3, 3, 9]) assert.equal(floorAtDoor(...atDoor(0.02, left)), null)
  const heights = [-0.6, -0.2, 0, 2].map((into) => floorAtDoor(...atDoor(into)))
  assert.deepEqual(heights, heights.toSorted((a, b) => a - b))
  assert.equal(heights.at(-1), DOOR.sill)
})

test('the parties come from different streets, and nobody appears in view of the player', () => {
  const player = WATCHES
  const sees = (x, y, z) => between({ x, z }, player) < 38
  const starts = []
  const v = visit(6, player, { sees })
  const known = new Set()
  v.run(200, () => {
    for (const { walkers, people } of v.scene?.walkers?.parties ?? []) if (walkers && !known.has(people)) {
      known.add(people)
      starts.push({ x: people[0].x, z: people[0].z })
      for (const p of people) assert.ok(!sees(p.x, 0, p.z), 'somebody appears before the eyes of the player')
    }
  })
  assert.equal(starts.length, 3)
  for (const [i, a] of starts.entries()) for (const b of starts.slice(i + 1)) assert.ok(between(a, b) > 20)
})

test('visitors pass a player who stands on the steps, or wait until the way is free', () => {
  const player = { ...placeOf(atDoor(-1.1, 0)) }
  const v = visit(7, player)
  let nearest = Infinity
  v.run(150, () => { for (const p of v.scene?.walkers?.members ?? []) nearest = Math.min(nearest, between(p, player)) })
  assert.ok(nearest > 0.35, `${nearest.toFixed(2)} m`)
  Object.assign(player, WATCHES)
  v.run(100)
  assert.ok(!v.scene, 'somebody did not go in')
})

test('the visitors do not make more scenes than are allowed', () => {
  for (const seed of [8, 9, 10, 11]) for (const most of [2, MOST]) {
    const v = visit(seed, WATCHES, { most })
    v.run(100, () => assert.ok(v.scenes.active.filter(({ group }) => !group.isAlways).length <= most))
  }
})

test('every visitor has a light in the hand, and all lights together are small', async () => {
  const characters = await readCharacters(churchgoers.members.map(({ id }) => id))
  const members = createMembers(churchgoers, characters, rng(1))
  const outfit = new Outfit(members)
  for (const _ of dressMembers(outfit, churchgoers));
  const { geometry } = outfit.mesh(null)
  const shine = geometry.attributes.shine.array
  assert.ok(shine.some((v) => v > 4))
  assert.ok(geometry.index.count / 3 < 5000, `${geometry.index.count / 3} triangles`)
  for (const { look, hold } of churchgoers.members) assert.equal(look[hold], true)
})
