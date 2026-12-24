import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { distanceToSegment } from '../../src/geo/polygon.js'
import { KERB } from '../../src/people/network.js'
import { rng } from '../../src/random.js'
import { snowmanFamily } from '../../src/scenes/groups/snowmanFamily.js'
import { createMembers } from '../../src/scenes/members.js'
import { stay } from '../../src/scenes/StandingGroup.js'
import { Family } from '../../src/scenes/snowman/Family.js'
import { Snowmen } from '../../src/scenes/snowman/Snowmen.js'
import { BASE, HEAD, HEIGHTS, MIDDLE } from '../../src/scenes/snowman/sizes.js'
import { END, PARTS, READY, STAGES, THINGS, ballsAt } from '../../src/scenes/snowman/plan.js'
import { Wearer } from '../../src/scenes/wear/Wearer.js'
import { readCharacters } from './characters.js'
import { loadCentre } from './world.js'

const characters = await readCharacters(snowmanFamily.members.map(({ id }) => id))
const NOBODY = { x: 1e4, z: 1e4 }
const spot = { at: [0, 0], heading: 0 }

function start({ snowmen = new Snowmen(), at = spot } = {}) {
  const members = createMembers(snowmanFamily, characters, rng(3))
  return new Family({ ...snowmanFamily, members }, stay(at, rng(4)), { walk: () => 0, random: rng(5), world: { snowmen } })
}
const byPart = (family, name) => family.members.find(({ part }) => part === name)
/** Runs the work up to a time. */
function until(family, time, player = NOBODY, step = 1 / 20) {
  while (family.site.time < time) family.update(step, { player })
}
/** Metres from the middle of a hand to the surface of a ball. */
function toBall(family, name, side, ball) {
  const wearer = new Wearer(byPart(family, name))
  wearer.follow()
  const { at, y, radius } = ballsAt(family.site.time)[ball]
  const { x, z } = family.place(at)
  return wearer.grip(side).distanceTo(new THREE.Vector3(x, y, z)) - radius
}

test('both hands stay on the ball while somebody presses, rolls, lifts and carries it', () => {
  const family = start()
  const works = [
    ['father', 'base', 1, STAGES.baseRolled - 0.1], ['girl', 'middle', 1, STAGES.middleRolled - 0.1],
    ['father', 'middle', STAGES.middleLifted + 0.6, STAGES.middleOn - 0.1], ['mother', 'head', 1, STAGES.headOn - 0.1],
  ]
  let worst = 0
  while (family.site.time < STAGES.headOn) {
    family.update(1 / 20, { player: NOBODY })
    for (const [name, ball, from, to] of works) {
      if (family.site.time < from || family.site.time > to) continue
      for (const side of ['L', 'R']) {
        const away = toBall(family, name, side, ball)
        worst = Math.max(worst, Math.abs(away))
        assert.ok(away > -0.05 && away < 0.09, `${name}, ${side}: ${away.toFixed(3)} m from the ball ${ball} at ${family.site.time.toFixed(1)} s, ${byPart(family, name).motion.clip}`)
      }
    }
  }
  assert.ok(worst > 0)
})

test('knees and back bend for a ball on the ground', () => {
  const family = start()
  const pose = (name) => {
    const wearer = new Wearer(byPart(family, name))
    const [head, hip, knee, foot] = ['Head', 'LThigh', 'LCalf', 'LFoot'].map((joint) => wearer.joint(joint))
    return { head: head.y, knee: hip.clone().sub(knee).angleTo(knee.clone().sub(foot)) }
  }
  until(family, 5)
  const packs = pose('father')
  assert.ok(packs.head < 1.05 && packs.knee > 1, JSON.stringify(packs))
  until(family, 25)
  const rolls = pose('father')
  assert.ok(rolls.head < 1.3 && rolls.knee > 0.3, JSON.stringify(rolls))
  until(family, END + 1)
  const stands = pose('father')
  assert.ok(stands.head > 1.5 && stands.knee < 0.3, JSON.stringify(stands))
})

test('the snowman grows from three small balls to three that lie on each other', () => {
  const sizes = (time) => Object.values(ballsAt(time)).map(({ radius }) => radius)
  let before = sizes(0)
  assert.deepEqual(before, [BASE.first, MIDDLE.first, HEAD.first])
  for (let time = 0; time <= END; time += 0.1) {
    const now = sizes(time)
    now.forEach((radius, i) => assert.ok(radius >= before[i] - 1e-9 && radius - before[i] < 0.02, `ball ${i} at ${time.toFixed(1)} s`))
    before = now
  }
  const { base, middle, head } = ballsAt(READY)
  assert.deepEqual([base, middle, head].map(({ at, y, radius }) => ({ right: Math.abs(at[0]) < 1e-6, ahead: Math.abs(at[1]) < 1e-6, y, radius })), [
    { right: true, ahead: true, y: HEIGHTS.base, radius: BASE.full },
    { right: true, ahead: true, y: HEIGHTS.middle, radius: MIDDLE.full },
    { right: true, ahead: true, y: HEIGHTS.head, radius: HEAD.full },
  ])
  for (const { from, to } of Object.values(THINGS)) assert.ok(from > STAGES.headOn && to <= READY && from < to)
})

test('balls and people move without a jump, and nobody walks through a ball or another person', () => {
  const dt = 1 / 30
  for (let time = 0; time < END; time += dt) {
    const [now, next] = [ballsAt(time), ballsAt(time + dt)]
    for (const name of Object.keys(now)) {
      const moved = Math.hypot(now[name].at[0] - next[name].at[0], now[name].at[1] - next[name].at[1], now[name].y - next[name].y)
      assert.ok(moved < 0.08, `the ball ${name} moves ${moved.toFixed(2)} m at ${time.toFixed(2)} s`)
    }
    const people = Object.entries(PARTS).map(([name, part]) => ({ name, at: part.when(time).at, next: part.when(time + dt).at }))
    for (const [i, p] of people.entries()) {
      assert.ok(Math.hypot(p.at[0] - p.next[0], p.at[1] - p.next[1]) < 0.05, `${p.name} jumps at ${time.toFixed(2)} s`)
      for (const q of people.slice(i + 1)) assert.ok(Math.hypot(p.at[0] - q.at[0], p.at[1] - q.at[1]) > 0.42, `${p.name} meets ${q.name} at ${time.toFixed(2)} s`)
      for (const { at, radius } of Object.values(now)) assert.ok(Math.hypot(p.at[0] - at[0], p.at[1] - at[1]) > radius + 0.13, `${p.name} is in a ball at ${time.toFixed(2)} s`)
    }
  }
})

test('the family waits for a player who is in the way, and goes on when the way is free', () => {
  const family = start()
  until(family, 20)
  const { at } = ballsAt(24).base
  const player = family.place(at)
  for (let t = 0; t < 30; t += 0.1) {
    family.update(0.1, { player })
    const ball = family.place(ballsAt(family.site.time).base.at)
    assert.ok(Math.hypot(ball.x - player.x, ball.z - player.z) > 0.5)
  }
  assert.ok(family.isWaiting && family.site.time < 24, `${family.site.time}`)
  until(family, END)
  assert.equal(family.isWaiting, false)
  // Now everybody stands, and the player can go anywhere.
  family.update(0.1, { player: family.place([0.2, 0.9]) })
  assert.equal(family.isWaiting, false)
})

test('a snowman stays for the rest of the visit, also when the player leaves too early', () => {
  const snowmen = new Snowmen()
  const family = start({ snowmen })
  until(family, 30)
  assert.equal(snowmen.isUsed(family.spot), false)
  // The player comes back, and the family is where the work was.
  const again = start({ snowmen })
  assert.equal(again.site, family.site)
  Family.end({ spot: family.spot }, { snowmen })
  snowmen.update(NOBODY)
  assert.equal(snowmen.isUsed(family.spot), true)
  assert.equal(snowmen.sites.length, 1)
  assert.equal(ballsAt(snowmen.sites[0].time).head.y, HEIGHTS.head)
})

test('the player gets no hint and nothing to do', () => {
  const family = start()
  for (const time of [1, 30, 60, END + 5]) {
    until(family, time)
    assert.deepEqual(family.offers, [])
  }
})

test('at each place the people and the balls have free, flat ground and are not on a street', () => {
  const { walk, free, network } = loadCentre()
  const streets = network.edges.filter(({ kind }) => KERB.has(kind))
  for (const at of snowmanFamily.spots) {
    const members = createMembers(snowmanFamily, characters, rng(3))
    const family = new Family({ ...snowmanFamily, members }, stay(at, rng(4)), { walk, random: rng(5) })
    const [x, z] = at.at
    const floor = walk(x, z, 1e3)
    for (let time = 0; time < END; time += 0.5) {
      const places = [...Object.values(PARTS).map((part) => part.when(time).at), ...Object.values(ballsAt(time)).map((ball) => ball.at)]
      for (const place of places.map((p) => family.place(p))) {
        const y = walk(place.x, place.z, floor + 1)
        const where = `${place.x.toFixed(1)}, ${place.z.toFixed(1)} at ${time} s`
        assert.ok(free(place.x, place.z, y + 0.3), `${where} is in an obstacle`)
        assert.ok(Math.abs(y - floor) < 0.35, `${where} is ${(y - floor).toFixed(2)} m above the snowman`)
        for (const { line } of streets) for (const [k, b] of line.entries()) if (k) assert.ok(distanceToSegment(place.x, place.z, line[k - 1], b) > 4, `${where} is on a street`)
      }
    }
  }
})
