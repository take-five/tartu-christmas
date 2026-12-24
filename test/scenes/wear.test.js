import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { advance } from '../../src/people/playback.js'
import { rng } from '../../src/random.js'
import { choir } from '../../src/scenes/groups/choir.js'
import { dogWalker } from '../../src/scenes/groups/dogWalker.js'
import { folkDress } from '../../src/scenes/groups/folkDress.js'
import { kindergarten } from '../../src/scenes/groups/kindergarten.js'
import { musician } from '../../src/scenes/groups/musician.js'
import { santa } from '../../src/scenes/groups/santa.js'
import { shoppers } from '../../src/scenes/groups/shoppers.js'
import { students } from '../../src/scenes/groups/students.js'
import { treeCarriers } from '../../src/scenes/groups/treeCarriers.js'
import { STANDING } from '../../src/scenes/groups/groups.js'
import { createMembers, dressMembers } from '../../src/scenes/members.js'
import { Outfit } from '../../src/scenes/wear/Outfit.js'
import { layer } from '../../src/scenes/wear/cloth.js'
import { readCharacters } from './characters.js'

const GROUPS = [folkDress, students, kindergarten, shoppers, treeCarriers, dogWalker]
const characters = await readCharacters([...GROUPS, ...STANDING].flatMap(({ members }) => members.flatMap(({ id }) => id ?? [])))

function dressed(group) {
  const members = createMembers(group, characters, rng(3))
  const people = members.filter(({ animal }) => !animal)
  const { pace = 0 } = group
  people.forEach((p) => Object.assign(p, { x: p.side ?? -p.at[0], z: p.at?.[1] ?? -p.back, heading: 0, speed: pace }))
  const outfit = new Outfit(people)
  for (const _ of dressMembers(outfit, group, members));
  const mesh = outfit.mesh(new THREE.MeshBasicMaterial())
  const step = (dt = 1 / 30) => {
    for (const p of people) {
      p.z += pace * dt
      advance(p.motion, p.character.clips, dt, (pace * dt) / p.scale)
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
  for (const group of [students, folkDress, withHats(santa, 1)]) {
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
  for (const group of [...GROUPS, ...STANDING]) {
    const { mesh } = dressed(group)
    assert.ok(mesh.geometry.index.count / 3 < 25_000, `${group.name}: ${mesh.geometry.index.count / 3} triangles`)
    assert.ok(!Array.from(mesh.geometry.attributes.position.array).some(Number.isNaN), `${group.name} has broken points`)
  }
})

/** Only the first people of the group wear a hat of the scene. */
const withHats = (group, count) => ({ ...group, members: group.members.slice(0, count) })

test('nobody has a gap between the head and the hat', () => {
  for (const group of [students, folkDress, withHats(santa, 1)]) {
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

const men = { ...folkDress, members: folkDress.members.filter(({ look }) => look.noHat && !look.wrapped) }

/** Calls `check` with one man at a time: standing, and in eight moments of his walk. */
function eachMan(check) {
  for (const member of men.members) {
    const made = dressed({ ...men, members: [member] })
    const [wearer] = made.outfit.wearers
    const { motion, character } = wearer.person
    const { index, attributes: { motif, position } } = made.mesh.geometry
    const coat = wearer.faces(['coat', 'scarf'], { isClose: true, low: 0.6, high: 1.2 }).filter((corners) => corners.every(({ isArm }) => !isArm))
    const isOf = (name) => Array.from({ length: motif.count }, (_, i) => motif.getZ(i) === layer(name))
    const show = (clip, time) => {
      Object.assign(motion, { clip, from: clip, time, fromTime: time })
      made.outfit.update(1 / 30)
      made.mesh.skeleton.update()
      const skinned = new THREE.Vector3()
      const pose = ({ p, bones }) => bones.reduce((at, [name, w]) => at.addScaledVector(skinned.copy(p).applyMatrix4(wearer.pose(name)), w), new THREE.Vector3()).applyMatrix4(wearer.place)
      check({ id: character.id, wearer, index, position, isOf, coat: coat.map((corners) => corners.map(pose)), all: made.points() })
    }
    show(character.acts.idle[0], 0)
    const { duration } = character.clips.walk_slow
    // One round before the check gives the coat its form.
    for (let k = 0; k < 8; k++) Object.assign(motion, { clip: 'walk_slow', from: 'walk_slow', time: (duration * k) / 8 }), made.outfit.update(1 / 30)
    for (let k = 0; k < 8; k++) show('walk_slow', (duration * k) / 8)
  }
}

const facesOf = (index, is) => Array.from({ length: index.count / 3 }, (_, i) => [0, 1, 2].map((k) => index.getX(i * 3 + k))).filter(([a]) => is(a))

test('the belt of a man lies on the coat all around the waist', () => {
  eachMan(({ id, coat, position, isOf, all }) => {
    const isBelt = isOf('belt')
    const high = Math.max(...isBelt.map((is, i) => (is ? position.getY(i) : 0)))
    const corners = coat.flat()
    const order = { array: [...corners.keys()] }
    const away = Math.max(...all.filter((_, i) => isBelt[i] && position.getY(i) > high - 0.06).map((p) => nearest(corners, order, p)))
    // A belt that goes around a button is this far from the cloth beside it.
    assert.ok(away < 0.05, `${id}: ${away.toFixed(3)} m`)
  })
})

test('the coat of a man does not cover his belt', () => {
  const [ray, axis, hit] = [new THREE.Ray(), new THREE.Vector3(), new THREE.Vector3()]
  eachMan(({ id, wearer, coat, index, isOf, position, all }) => {
    const isBelt = isOf('belt')
    const lower = facesOf(index, (i) => !isBelt[i] && position.getY(i) < 1.2).map((f) => f.map((i) => all[i]))
    let hidden = 0
    for (const [a, b, c] of facesOf(index, (i) => isBelt[i])) {
      const at = new THREE.Vector3().add(all[a]).add(all[b]).add(all[c]).divideScalar(3)
      axis.copy(wearer.joint('Pelvis').applyMatrix4(wearer.place)).setY(at.y)
      ray.set(at, at.clone().sub(axis).normalize())
      hidden += [...lower, ...coat].some((f) => ray.intersectTriangle(...f, false, hit) && hit.distanceTo(at) < 0.08)
    }
    assert.equal(hidden, 0, `${id}: ${hidden} covered pieces of the belt`)
  })
})

test('the hat of a man is an oval that is as wide as the head below it', () => {
  eachMan(({ id, wearer, position, isOf }) => {
    const { eye } = wearer.person.character
    const isHair = isOf('hair')
    const points = isHair.map((hair, i) => ({ hair, x: position.getX(i), y: position.getY(i) - eye, z: position.getZ(i) }))
    const width = (list) => Math.max(...list.map(({ x }) => x)) - Math.min(...list.map(({ x }) => x))
    const crown = points.filter(({ hair, y }) => !hair && y > 0.1 && y < 0.15)
    const hair = points.filter((p) => p.hair && p.y < 0.05)
    const head = hair.length ? hair : wearer.body.filter(({ p, part }) => part === 'skin' && p.y > eye + 0.02 && p.y < eye + 0.05).map(({ p }) => p)
    assert.ok(width(crown) > width(head) - 0.004, `${id}: the hat is ${width(crown).toFixed(3)} m wide, and the head ${width(head).toFixed(3)} m`)
    const middle = { x: 0, z: (Math.max(...crown.map(({ z }) => z)) + Math.min(...crown.map(({ z }) => z))) / 2 }
    const side = Math.max(...crown.map(({ x }) => x))
    const front = Math.max(...crown.map(({ z }) => z - middle.z))
    // All points of an oval have the value 1.
    const off = crown.map(({ x, z }) => Math.hypot(x / side, (z - middle.z) / front)).filter((v) => v < 0.93)
    assert.equal(off.length, 0, `${id}: ${off.length} dents`)
  })
})

test('the hair of a man has strands down to the neck', () => {
  eachMan(({ id, wearer, position, isOf }) => {
    if (!wearer.body.some(({ part }) => part === 'hat')) return
    const isHair = isOf('hair')
    const behind = isHair.map((is, i) => (is && position.getZ(i) < 0 ? position.getY(i) : Infinity))
    assert.ok(Math.min(...behind) < wearer.person.character.eye - 0.02, `${id}: no hair at the back`)
  })
})

test('Santa holds the neck of the sack in each pose, and the beard does not hide the mouth', () => {
  const made = dressed(withHats(santa, 1))
  const [wearer] = made.outfit.wearers
  const { eye } = wearer.person.character
  for (const clip of ['pose-sack', 'pose-sackWave']) for (let k = 0; k < 6; k++) {
    Object.assign(wearer.person.motion, { clip, from: clip, time: k * 0.8 })
    made.outfit.update(1 / 30)
    made.mesh.skeleton.update()
    const away = nearest(made.points(), made.mesh.geometry.index, wearer.grip('L'))
    assert.ok(away < 0.045, `${clip}: ${away.toFixed(3)} m`)
  }
  const { motif, position } = made.mesh.geometry.attributes
  const beard = Array.from({ length: motif.count }, (_, i) => i).filter((i) => motif.getZ(i) === layer('beard') && Math.abs(position.getX(i)) < 0.02 && position.getY(i) < eye - 0.08)
  assert.ok(Math.max(...beard.map((i) => position.getY(i))) < eye - 0.085)
})

test('the coat of Santa is made in seven steps, because the whole coat makes a picture late', () => {
  const people = createMembers(santa, characters, rng(3))
  const steps = (group) => [...dressMembers(new Outfit(people), group)].length
  const [{ dress }, ...others] = santa.members
  assert.equal(steps({ members: [{ dress: [dress[1]] }, ...others.map(() => ({}))] }), 7)
})

test('a person without a hat has hair, because a model with an own hat is bald below it', () => {
  for (const group of [...GROUPS, ...STANDING]) {
    const made = dressed(group)
    for (const { person, body } of made.outfit.wearers) {
      if (!person.look?.noHat || person.look.noHair || !body.some(({ part }) => part === 'hat')) continue
      const { motif } = made.mesh.geometry.attributes
      const covers = ['hair', 'fur', 'beard'].map(layer)
      assert.ok(Array.from({ length: motif.count }, (_, i) => motif.getZ(i)).some((l) => covers.includes(l)), `${group.name}: ${person.character.id} has no hair`)
    }
  }
})

test('a violinist holds the violin and the bow in each pose, and the bow lies on the strings while the violin plays', () => {
  const { people, outfit, mesh, step, points } = dressed(musician)
  const [player] = people
  for (const clip of ['pose-violin', 'pose-violinNod', 'pose-violinRest', 'pose-violinRestNod']) for (const share of [0, 0.2, 0.35, 0.5]) {
    Object.assign(player.motion, { clip, from: clip, fade: 1, time: share * player.character.clips[clip].duration })
    step(0)
    const all = points()
    for (const side of ['L', 'R']) {
      const away = nearest(all, mesh.geometry.index, outfit.wearers[0].grip(side))
      assert.ok(away < 0.03, `${clip} at ${share}: ${side} is ${away.toFixed(3)} m from what it holds`)
    }
  }
})

test('every singer holds an open folder with both hands', () => {
  const singers = choir.members.slice(1)
  assertHeld({ ...choir, members: singers.map((m) => ({ ...m, pose: 'pose-sing' })) }, singers.flatMap((_, i) => [[i, 'L'], [i, 'R']]), 0.03)
})

test('a mouth is closed without a voice, and opens on the face of its singer', () => {
  const { people, outfit, mesh, step } = dressed({ ...choir, members: choir.members.slice(1).map((m) => ({ ...m, dress: m.dress.slice(1) })) })
  const box = () => mesh.geometry.attributes.position.count / people.length
  const size = (i) => {
    const count = box()
    const all = Array.from({ length: count }, (_, k) => mesh.getVertexPosition(i * count + k, new THREE.Vector3()))
    return new THREE.Box3().setFromPoints(all)
  }
  for (const [i] of people.entries()) assert.equal(size(i).getSize(new THREE.Vector3()).length(), 0)
  for (const p of people) p.mouth = 1
  step(0)
  for (const [i, p] of people.entries()) {
    const made = size(i)
    const { x, y } = made.getSize(new THREE.Vector3())
    assert.ok(x < 0.04 && y > 0.015 && y < 0.022, `${p.character.id}: ${x}, ${y}`)
    assert.ok(made.getCenter(new THREE.Vector3()).distanceTo(outfit.wearers[i].joint('LUpperlip').applyMatrix4(outfit.wearers[i].place)) < 0.035, `${p.character.id}: ${made.getCenter(new THREE.Vector3()).sub(outfit.wearers[i].joint('LUpperlip').applyMatrix4(outfit.wearers[i].place)).toArray().map((v) => v.toFixed(3))}`)
  }
})
