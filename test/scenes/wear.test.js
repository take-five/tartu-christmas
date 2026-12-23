import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { advance } from '../../src/people/playback.js'
import { rng } from '../../src/random.js'
import { folkDress } from '../../src/scenes/groups/folkDress.js'
import { kindergarten } from '../../src/scenes/groups/kindergarten.js'
import { shoppers } from '../../src/scenes/groups/shoppers.js'
import { students } from '../../src/scenes/groups/students.js'
import { treeCarriers } from '../../src/scenes/groups/treeCarriers.js'
import { createMembers, dressMembers } from '../../src/scenes/members.js'
import { Outfit } from '../../src/scenes/wear/Outfit.js'
import { readCharacters } from './characters.js'

const GROUPS = [folkDress, students, kindergarten, shoppers, treeCarriers]
const characters = await readCharacters(GROUPS.flatMap(({ members }) => members.map(({ id }) => id)))

function dressed(group) {
  const people = createMembers(group, characters, rng(3))
  people.forEach((p) => Object.assign(p, { x: p.side, z: -p.back, heading: 0, speed: group.pace }))
  const outfit = new Outfit(people)
  for (const _ of dressMembers(outfit, group));
  const mesh = outfit.mesh(new THREE.MeshBasicMaterial())
  const step = (dt = 1 / 30) => {
    for (const p of people) {
      p.z += group.pace * dt
      advance(p.motion, p.character.clips, dt, (group.pace * dt) / p.scale)
    }
    outfit.update(dt)
    mesh.skeleton.update()
  }
  const points = () => Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) => mesh.getVertexPosition(i, new THREE.Vector3()))
  step()
  return { people, outfit, mesh, step, points }
}

/** Metres from a place to the surface of the nearest triangle. */
function nearest(points, { array: index }, p) {
  const triangle = new THREE.Triangle()
  const closest = new THREE.Vector3()
  let best = Infinity
  for (let i = 0; i < index.length; i += 3) {
    triangle.set(points[index[i]], points[index[i + 1]], points[index[i + 2]])
    if (triangle.a.distanceTo(p) - 0.6 < best) best = Math.min(best, triangle.closestPointToPoint(p, closest).distanceTo(p))
  }
  return best
}

/** Every hand that holds something touches it during the whole step. The closed hand is about 4 cm thick. */
function assertHeld(group, hands, reach = 0.045) {
  const { outfit, mesh, step, points } = dressed(group)
  for (let i = 0; i < 40; i++) {
    step()
    if (i % 5) continue
    const all = points()
    for (const [who, side] of hands) {
      const away = nearest(all, mesh.geometry.index, outfit.wearers[who].grip(side))
      assert.ok(away < reach, `person ${who}, hand ${side}: ${away.toFixed(3)} m`)
    }
  }
}

test('every child and both teachers have a hand at the rope', () => {
  assertHeld(kindergarten, [[0, 'L'], [11, 'R'], ...Array.from({ length: 10 }, (_, i) => [i + 1, i % 2 ? 'L' : 'R'])])
})

// The tip of the tree is thicker than the opening of a fist, and the hand holds its middle.
test('both carriers hold the tree', () => assertHeld(treeCarriers, [[0, 'R'], [1, 'R']], 0.065))

test('the bags of the shoppers hang from their hands', () => assertHeld(shoppers, [0, 1, 2].flatMap((i) => [[i, 'L'], [i, 'R']])))

test('a rope or a bag stays above the ground, and a skirt does not touch it', () => {
  for (const group of [kindergarten, shoppers, treeCarriers, folkDress]) {
    const { step, points } = dressed(group)
    for (let i = 0; i < 20; i++) step()
    const low = Math.min(...points().map((p) => p.y))
    assert.ok(low > 0.02, `${group.name}: ${low.toFixed(3)} m`)
  }
})

test('every cap and hat covers the top of its head and moves with it', () => {
  for (const group of [students, folkDress]) {
    const { outfit, points, step } = dressed(group)
    for (let i = 0; i < 17; i++) step()
    const all = points()
    for (const wearer of outfit.wearers) {
      const head = wearer.joint('Head').applyMatrix4(wearer.place)
      const above = all.filter((p) => Math.hypot(p.x - head.x, p.z - head.z) < 0.16 && p.y > head.y)
      assert.ok(above.length > 40, `${group.name} ${wearer.person.character.id}: ${above.length} points`)
    }
  }
})

test('people of a group do not walk in the same rhythm', () => {
  for (const group of GROUPS) {
    const { people } = dressed(group)
    const phases = people.map(({ motion, character }) => motion.time / character.clips[motion.clip].duration)
    assert.ok(new Set(phases.map((v) => v.toFixed(3))).size === people.length, group.name)
  }
})

test('the clothes of one group stay inside the budget', () => {
  for (const group of GROUPS) {
    const { mesh } = dressed(group)
    assert.ok(mesh.geometry.index.count / 3 < 25_000, `${group.name}: ${mesh.geometry.index.count / 3} triangles`)
    assert.ok(!Array.from(mesh.geometry.attributes.position.array).some(Number.isNaN), `${group.name} has broken points`)
  }
})

test('nobody has a gap between the head and the hat', () => {
  for (const group of [students, folkDress]) {
    const { outfit, mesh, points } = dressed(group)
    const all = points()
    for (const wearer of outfit.wearers) {
      // The upper end of the skin and of the hair in each direction, in the frame of the head.
      const { eye } = wearer.person.character
      const move = wearer.pose('Head').clone().premultiply(wearer.place)
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2
        const from = new THREE.Vector3(Math.sin(angle) * 0.4, eye + 0.075, Math.cos(angle) * 0.4).applyMatrix4(move)
        const to = new THREE.Vector3(0, eye + 0.075, 0).applyMatrix4(move)
        const ray = new THREE.Ray(from, to.sub(from).normalize())
        const { array: index } = mesh.geometry.index
        let hit = false
        for (let k = 0; k < index.length && !hit; k += 3) {
          if (all[index[k]].distanceTo(from) < 0.7) hit = ray.intersectTriangle(all[index[k]], all[index[k + 1]], all[index[k + 2]], false, new THREE.Vector3()) !== null
        }
        assert.ok(hit, `${group.name} ${wearer.person.character.id}: nothing at ${Math.round((angle * 180) / Math.PI)} degrees`)
      }
    }
  }
})
