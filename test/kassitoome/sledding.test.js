import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Hill } from '../../src/kassitoome/Hill.js'
import { Sledding } from '../../src/kassitoome/Sledding.js'
import { LAMPS, LANES, locate, place } from '../../src/kassitoome/site.js'
import { LightField } from '../../src/light/LightField.js'
import { Cast } from '../../src/people/cast.js'
import { rng } from '../../src/random.js'
import { loadCity } from '../centre.js'
import { loadPeople } from '../support/people.js'

const city = loadCity()
const { ground } = city.terrain
const trees = city.trees.filter(([x, z]) => Math.abs(locate(x, z)[1]) < 20 && Math.abs(locate(x, z)[0] - 20) < 40)
const far = { x: 1e6, z: 1e6 }
const FPS = 30
const create = (seed = 3) => new Sledding({ ground, random: rng(seed) })
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

function run(sledding, seconds, player, check) {
  for (let i = 0; i < seconds * FPS; i++) {
    sledding.update(1 / FPS, player(i / FPS))
    check(i / FPS)
  }
}

test('the lanes lie on the real slope and are free of trees and lamps', () => {
  for (const { o, ends } of LANES) {
    const heights = [0, 10, 20, 30].map((s) => ground(...place(s, o)))
    assert.ok(heights[0] - heights[3] > 6.5, `the slope is ${heights[0] - heights[3]} m high`)
    for (let s = -4; s < ends[1] + 2; s++) {
      const [x, z] = place(s, o)
      for (const t of trees) assert.ok(Math.hypot(t[0] - x, t[1] - z) > 3, `a tree at ${t[0]}, ${t[1]}`)
      for (const l of city.lamps) assert.ok(Math.hypot(l.x - x, l.z - z) > 3, `a lamp at ${l.x}, ${l.z}`)
    }
  }
  for (const lamp of LAMPS) assert.ok(city.lamps.includes(lamp) && lamp.guess)
})

test('children keep their distance for ten minutes, ride, brake and walk up again', () => {
  for (const seed of [1, 2, 3]) {
    const sledding = create(seed)
    const { children, people } = sledding
    const rides = new Map(children.map((c) => [c, 0]))
    const last = new Map(children.map((c) => [c, null]))
    let [fastest, least, pair] = [0, Infinity, null]
    run(sledding, 600, () => far, (t) => {
      for (const c of children) {
        if (c.stage === 'ride') fastest = Math.max(fastest, c.v)
        if (c.stage === 'rise' && last.get(c).stage === 'ride') rides.set(c, rides.get(c) + 1)
        const before = last.get(c)
        if (before) assert.ok(gap(before, c) < 0.3, `${c.stage}: ${gap(before, c)} m in one step`)
        last.set(c, { x: c.x, z: c.z, stage: c.stage })
        for (const [x, z] of trees) assert.ok(Math.abs(x - c.x) > 1 || Math.abs(z - c.z) > 1, 'a child is at a tree')
      }
      if (t < 5) return
      people.forEach((p, i) => people.slice(i + 1).forEach((q) => { if (gap(p, q) < least) [least, pair] = [gap(p, q), `${p.stage} and ${q.stage} at ${locate(p.x, p.z).map((v) => v.toFixed(1))}`] }))
    })
    assert.ok(least > 0.8, `${pair}: ${least.toFixed(2)} m with seed ${seed}`)
    assert.ok(fastest > 4.5 && fastest < 9, `the fastest sled has ${fastest} m/s`)
    assert.ok(Math.min(...rides.values()) >= 4, `rides: ${[...rides.values()]}`)
  }
})

test('nobody runs into a player on the slope, and the rides go on afterwards', () => {
  const spots = [[20, 0], [20, 4], [30, -4], [0, 0], [25, 9]]
  for (const [s, o] of spots) {
    const [x, z] = place(s, o)
    const sledding = create(7)
    run(sledding, 40, () => far, () => {})
    let ridden = 0
    // The player comes from the side and walks into a lane.
    const player = (t) => { const [px, pz] = place(s, o + 14 * Math.max(0, 1 - t / 8)); return { x: px, z: pz } }
    run(sledding, 60, player, (t) => {
      for (const c of sledding.children) assert.ok(gap(c, player(t)) > (c.stage === 'ride' ? 0.8 : 0.5), `${c.stage}: ${gap(c, player(t)).toFixed(2)} m from the player`)
    })
    run(sledding, 120, () => far, () => { ridden += sledding.children.some((c) => c.stage === 'ride') })
    assert.ok(ridden > FPS * 10, `after the player left ${x}, ${z}`)
  }
})

test('nobody in a long coat rides', async () => {
  const characters = await loadPeople()
  const cast = new Cast(characters, rng(5))
  const riders = Array.from({ length: 40 }, () => cast.choose({ x: 0, z: 0 }, { child: true, rides: true }))
  assert.ok(riders.every(({ character, acts }) => character.age === 'child' && character.id !== 'c3' && acts.pull === 'pull'))
  assert.ok(new Set(riders.map((r) => r.character)).size > 5)
})

test('the hill gets ready over some frames, because all of the work makes the first picture of the place late', async () => {
  const cast = new Cast(await loadPeople(), rng(5))
  const hill = new Hill({ scene: new THREE.Group(), field: new LightField(), terrain: city.terrain, cast })
  const [x, z] = place(20, 30)
  hill.update(1 / 60, { x, z })
  const [{ time }] = hill.sledding.parents
  hill.update(1 / 60, { x, z })
  const passed = hill.sledding.parents[0].time - time
  assert.ok(passed > 0 && passed < 5, `${passed} s of the slope in one frame`)
  assert.equal(hill.people.length, 0, 'nobody appears before the children are on their way')
  for (let i = 0; i < 30; i++) hill.update(1 / 60, { x, z })
  assert.equal(hill.people.length, hill.sledding.people.length)
  assert.ok(new Set(hill.sledding.children.map(({ stage }) => stage)).size > 1)
})
